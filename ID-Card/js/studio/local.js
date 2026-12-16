/**
 * 本機暫存：網路斷掉或關掉分頁，回來還能接著填。
 *
 * 每個帳號各存一份（key 帶 user id），同一台裝置換人登入時，
 * 不會看到或上傳上一個人的內容。雲端草稿永遠優先；這份只是備援。
 */
import { LOCAL_DRAFT_KEY } from "../config.js";
import { normalizeProfile } from "../shared/profile.js";
import { studioState, setPhoto } from "./state.js";
import { blobToDataUrl, dataUrlToBlob } from "./photo.js";

let timer = null;

function keyFor(userId) {
  return userId ? LOCAL_DRAFT_KEY + ":" + userId : "";
}

/** 立即寫入本機暫存；沒登入、無痕模式或空間不足就略過。 */
export async function saveLocalNow() {
  const key = keyFor(studioState.userId);
  if (!key) return false;
  try {
    const photo = studioState.photoBlob ? await blobToDataUrl(studioState.photoBlob) : "";
    localStorage.setItem(key, JSON.stringify({
      profile: normalizeProfile(studioState.profile),
      photo,
      savedAt: Date.now()
    }));
    return true;
  } catch (err) {
    return false;
  }
}

/** 輸入時延遲 600ms 再存，避免每打一個字就寫一次。 */
export function saveLocalSoon() {
  window.clearTimeout(timer);
  timer = window.setTimeout(saveLocalNow, 600);
}

/**
 * 把這個帳號在這台裝置上的暫存還原到 state。
 * @param {string} userId
 * @returns {Promise<boolean>} 有找到暫存時回 true。
 */
export async function restoreLocal(userId) {
  const key = keyFor(userId);
  if (!key) return false;
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(key) || "null");
  } catch (err) {
    raw = null;
  }
  if (!raw || typeof raw !== "object") return false;
  studioState.profile = normalizeProfile(raw.profile);
  if (typeof raw.photo === "string" && raw.photo.startsWith("data:image/")) {
    try {
      setPhoto(await dataUrlToBlob(raw.photo), { dirty: true });
    } catch (err) {
      setPhoto(null, { dirty: false });
    }
  }
  return true;
}

/** 清除目前帳號在這台裝置的暫存（不影響雲端）。 */
export function clearLocal() {
  window.clearTimeout(timer);
  const key = keyFor(studioState.userId);
  try {
    if (key) localStorage.removeItem(key);
    // 舊版（還沒分帳號時）留下的暫存一起清掉。
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  } catch (err) {
    /* 無痕模式等情況下 localStorage 不可用，沒什麼好清的。 */
  }
}
