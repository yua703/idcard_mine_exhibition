/**
 * 登入關卡、帳號、存到雲端、發布。
 *
 * 一進製作端先看到登入畫面（#gate）；確認登入成功、雲端資料載入完，
 * 才顯示編輯畫面（#app）。登出時清空畫面與這台裝置的暫存，
 * 同一台裝置換人登入也看不到上一個人的資料。
 *
 * 資料讀寫在 cloud.js，登入流程在 auth.js；這裡只管畫面與按鈕。
 */
import { DEFAULT_PROFILE } from "../config.js";
import { studioState as state, setPhoto } from "./state.js";
import { studioDom as dom } from "./dom.js";
import {
  getSession, onAuthChange, signInWithEmail, signInWithPassword, signOut, signUpWithPassword, updatePassword
} from "./auth.js";
import { getClient } from "../shared/supabase.js";
import { hasProfileContent } from "../shared/profile.js";
import { getMyCard, loadDraft, publishProfile, saveDraft } from "./cloud.js";
import { clearLocal, restoreLocal } from "./local.js";
import { copyText, isLocalUrl, openShare, viewerUrl } from "./share.js";
import { toast } from "../shared/toast.js";
import { startLoading, withLoading } from "../shared/loading.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let onDataChanged = () => {};
let busy = false;
let adopting = "";

/* ------------------------------ 畫面切換 ------------------------------ */

/** "checking" = 確認登入中；"signedOut" = 顯示登入表單；"signedIn" = 顯示編輯畫面。 */
function showStage(stage, statusMessage, step) {
  dom.gate.hidden = stage === "signedIn";
  dom.app.hidden = stage !== "signedIn";
  dom.gateChecking.hidden = stage !== "checking";
  dom.gateForm.hidden = stage !== "signedOut";
  if (typeof statusMessage === "string") dom.signInStatus.textContent = statusMessage;
  if (step) dom.gateStep.textContent = step;
  if (stage === "signedOut") dom.signInEmail.focus();
  window.scrollTo({ top: 0 });
}

function renderAccount(email = "") {
  dom.accountEmail.textContent = email;
  const url = state.publishedVersion ? viewerUrl(state.cardCode) : "";
  dom.accountUrl.textContent = url || "尚未發布。按下方「發布」後就會產生。";
  dom.accountUrl.classList.toggle("is-empty", !url);
  dom.accountLocalWarn.hidden = !(url && isLocalUrl(url));
  dom.accountCopy.disabled = !url;
  dom.accountOpen.hidden = !url;
  if (url) dom.accountOpen.href = url;
}

function setSaveState(message) {
  dom.saveState.textContent = message;
}

/** 清空編輯內容（登出、換帳號時）。 */
function resetEditor() {
  state.profile = { ...DEFAULT_PROFILE, skills: [], links: [] };
  setPhoto(null, { dirty: false });
  onDataChanged();
}

/* ------------------------------ 登入後 ------------------------------ */

/**
 * 登入成功：取得專屬代碼 → 載入雲端草稿（沒有就用這台裝置的暫存）→ 顯示編輯畫面。
 */
async function adoptSession(session) {
  if (adopting === session.user.id || state.userId === session.user.id) return;
  adopting = session.user.id;
  const stop = startLoading();
  showStage("checking", undefined, "登入成功，正在載入你的資料…");
  try {
    if (state.userId && state.userId !== session.user.id) resetEditor();
    state.userId = session.user.id;
    dom.gateStep.textContent = "取得你的專屬網址…";
    const me = await getMyCard(state.userId);
    state.cardCode = me.cardCode;
    state.publishedVersion = me.publishedVersion;

    dom.gateStep.textContent = "載入上次存的內容與照片…";
    const draft = await loadDraft(state.userId);
    if (draft && hasProfileContent(draft.profile)) {
      state.profile = draft.profile;
      setPhoto(draft.photoBlob, { dirty: false });
      setSaveState("已載入雲端上的內容。");
    } else if (await restoreLocal(state.userId)) {
      setSaveState("已載入這台裝置上次的暫存，記得存到雲端。");
    } else {
      resetEditor();
      setSaveState("從照片開始填吧。");
    }
    onDataChanged();
    renderAccount(session.user.email || "");
    showStage("signedIn");
    toast("已登入：" + (session.user.email || "你的帳號"), 2800);
  } catch (err) {
    state.userId = "";
    showStage("signedOut", "登入成功，但讀取雲端資料失敗：" + (err && err.message ? err.message : "請稍後再試。"));
  } finally {
    adopting = "";
    stop();
  }
}

function onSignedOut(message = "已登出。") {
  clearLocal();
  state.userId = "";
  state.cardCode = "";
  state.publishedVersion = 0;
  resetEditor();
  dom.signInPassword.value = "";
  dom.newPassword.value = "";
  showStage("signedOut", message);
}

/* ------------------------------ 存檔與發布 ------------------------------ */

async function save({ silent = false } = {}) {
  await saveDraft({ userId: state.userId, profile: state.profile, photoBlob: state.photoBlob, photoDirty: state.photoDirty });
  state.photoDirty = false;
  setSaveState("已存到雲端 · " + new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }));
  if (!silent) toast("已存到雲端。按「發布」別人才看得到更新。", 3600);
}

async function publish() {
  if (!state.profile.name.trim()) {
    toast("至少要填姓名才能發布。", 3600);
    dom.tabEdit.click();
    dom.profileName.focus();
    return;
  }
  const result = await publishProfile({
    userId: state.userId,
    profile: state.profile,
    photoBlob: state.photoBlob,
    photoDirty: state.photoDirty
  });
  state.photoDirty = false;
  state.publishedVersion = result.version;
  renderAccount(dom.accountEmail.textContent);
  setSaveState("已發布第 " + result.version + " 版。");
  openShare();
}

/** 同一時間只跑一個按鈕動作；期間顯示進度條與按鈕轉圈。 */
async function runAction(button, label, task) {
  if (busy) return;
  busy = true;
  try {
    await withLoading(task, { button, label });
  } finally {
    busy = false;
  }
}

function reportError(prefix) {
  return (err) => toast(prefix + (err && err.message ? err.message : "請稍後再試。"), 6000);
}

/* ------------------------------ 登入表單 ------------------------------ */

async function submitPassword(mode) {
  const email = dom.signInEmail.value.trim();
  const password = dom.signInPassword.value;
  if (!EMAIL.test(email)) {
    dom.signInStatus.textContent = "請先填入完整的 email。";
    dom.signInEmail.focus();
    return;
  }
  if (password.length < 8) {
    dom.signInStatus.textContent = "密碼至少要 8 碼。";
    dom.signInPassword.focus();
    return;
  }
  const button = mode === "signup" ? dom.signUpBtn : dom.signInBtn;
  dom.signInBtn.disabled = true;
  dom.signUpBtn.disabled = true;
  dom.signInStatus.textContent = mode === "signup" ? "正在建立帳號…" : "正在確認帳號密碼…";
  try {
    await withLoading(async () => {
      if (mode === "signup") {
        const signedIn = await signUpWithPassword(email, password);
        dom.signInStatus.textContent = signedIn
          ? "帳號已建立，正在登入…"
          : "帳號已建立。請到信箱點開確認信，回來後再按「登入」。";
      } else {
        await signInWithPassword(email, password);
        dom.signInStatus.textContent = "登入成功，正在載入…";
      }
    }, { button, label: mode === "signup" ? "註冊中…" : "登入中…" });
    dom.signInPassword.value = "";
  } catch (err) {
    dom.signInStatus.textContent = err.message || "操作失敗，請稍後再試。";
  } finally {
    dom.signInBtn.disabled = false;
    dom.signUpBtn.disabled = false;
  }
}

async function sendMagicLink() {
  const email = dom.signInEmail.value.trim();
  if (!EMAIL.test(email)) {
    dom.signInStatus.textContent = "請先在上面填入你的 email，再按這個。";
    dom.signInEmail.focus();
    return;
  }
  dom.signInStatus.textContent = "正在寄出登入連結…";
  try {
    await withLoading(() => signInWithEmail(email, { shouldCreateUser: false }), { button: dom.magicLinkBtn, label: "寄送中…" });
    dom.signInStatus.textContent = "登入連結已寄到 " + email + "，請到信箱點開（也可能在垃圾信件匣）。登入後可以在「04」設定密碼。";
  } catch (err) {
    dom.signInStatus.textContent = err.message || "寄出失敗，請稍後再試。";
  }
}

async function savePassword() {
  const password = dom.newPassword.value;
  if (password.length < 8) {
    toast("密碼至少要 8 碼。", 3200);
    dom.newPassword.focus();
    return;
  }
  await updatePassword(password);
  dom.newPassword.value = "";
  toast("密碼已設定，下次可以直接用 email + 密碼登入。", 4200);
}

/**
 * 處理登入連結回來時網址上的 `?code=` / `#access_token=` / error。
 * @returns {Promise<boolean>} 可以繼續一般初始化時回 true。
 */
async function handleAuthLink() {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const hasCode = url.searchParams.has("code");
  const failed = url.searchParams.get("error") || hash.get("error");
  if (!hasCode && !hash.has("access_token") && !failed) return true;

  // 先清掉參數，重新整理時才不會重複交換已用過的 code。
  window.history.replaceState(null, "", url.pathname);
  if (failed) {
    showStage("signedOut", "登入連結已過期或已使用過，請重新寄一次。");
    return false;
  }
  const client = getClient();
  if (hasCode && client) {
    const { error } = await client.auth.exchangeCodeForSession(url.searchParams.get("code"));
    if (error) {
      showStage("signedOut", "登入連結無效：" + error.message + "。請重新寄一次。");
      return false;
    }
  }
  return true;
}

/* ------------------------------ 初始化 ------------------------------ */

/**
 * @param {() => void} dataChangedHandler 內容整個換掉後（載入、登出）重畫表單與預覽
 */
export async function initCloudUi(dataChangedHandler) {
  onDataChanged = dataChangedHandler;
  showStage("checking", undefined, "確認登入狀態…");

  dom.signInBtn.addEventListener("click", () => submitPassword("signin"));
  dom.signUpBtn.addEventListener("click", () => submitPassword("signup"));
  dom.signInEmail.addEventListener("keydown", (event) => {
    if (event.key === "Enter") dom.signInPassword.focus();
  });
  dom.signInPassword.addEventListener("keydown", (event) => {
    if (event.key === "Enter") dom.signInBtn.click();
  });
  dom.magicLinkBtn.addEventListener("click", sendMagicLink);

  dom.signOutBtn.addEventListener("click", () => signOut().catch(reportError("登出失敗：")));
  dom.accountCopy.addEventListener("click", () => copyText(viewerUrl(state.cardCode)));
  dom.setPasswordBtn.addEventListener("click", () => {
    runAction(dom.setPasswordBtn, "儲存中…", () => savePassword().catch(reportError("設定密碼失敗：")));
  });
  dom.saveBtn.addEventListener("click", () => {
    runAction(dom.saveBtn, "存檔中…", () => save().catch(reportError("存檔失敗：")));
  });
  dom.publishBtn.addEventListener("click", () => {
    runAction(dom.publishBtn, "發布中…", () => publish().catch(reportError("發布失敗：")));
  });

  if (!getClient()) {
    showStage("signedOut", "雲端服務沒有載入，請確認網路後重新整理頁面。");
    return;
  }

  onAuthChange((session) => {
    if (session) adoptSession(session);
    else if (state.userId) onSignedOut();
  });

  const stop = startLoading();
  try {
    if (!(await handleAuthLink())) return;
    const session = await getSession();
    if (session) await adoptSession(session);
    else showStage("signedOut", "");
  } catch (err) {
    showStage("signedOut", (err && err.message) || "雲端服務暫時無法使用，請稍後再試。");
  } finally {
    stop();
  }
}
