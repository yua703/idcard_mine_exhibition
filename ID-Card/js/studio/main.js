/**
 * 製作端入口。
 *
 * 1. 綁定表單；任何修改都會重畫預覽並自動存到本機（每個帳號各一份）。
 * 2. 初始化帳號：先顯示登入畫面，登入成功並載入雲端資料後才進編輯畫面。
 */
import { studioState } from "./state.js";
import { studioDom as dom } from "./dom.js";
import { initForm, renderForm } from "./form.js";
import { saveLocalSoon } from "./local.js";
import { initCloudUi } from "./cloud-ui.js";
import { initShare } from "./share.js";
import { renderProfileCard } from "../shared/profile-card.js";
import { toast } from "../shared/toast.js";

let previewQueued = false;

/** 預覽用 requestAnimationFrame 合併，快速打字時一幀只畫一次。 */
function renderPreview() {
  if (previewQueued) return;
  previewQueued = true;
  requestAnimationFrame(() => {
    previewQueued = false;
    renderProfileCard(dom.previewCard, studioState.profile, {
      photoUrl: studioState.photoUrl,
      withActions: true,
      preview: true
    });
    // 預覽裡的按鈕只是樣子，點了不做事。
    dom.previewCard.querySelectorAll("button").forEach((button) => { button.tabIndex = -1; });
  });
}

/** 編輯／預覽分頁。預覽只在切過去時畫，打字時不用每次重畫看不到的東西。 */
function showTab(tab) {
  const preview = tab === "preview";
  dom.editPane.hidden = preview;
  dom.previewPane.hidden = !preview;
  dom.tabEdit.classList.toggle("is-active", !preview);
  dom.tabPreview.classList.toggle("is-active", preview);
  dom.tabEdit.setAttribute("aria-selected", String(!preview));
  dom.tabPreview.setAttribute("aria-selected", String(preview));
  if (preview) renderPreview();
  window.scrollTo({ top: 0 });
}

function onChange() {
  if (!dom.previewPane.hidden) renderPreview();
  saveLocalSoon();
  dom.saveState.textContent = "有修改還沒存到雲端；按「發布」別人才會看到。";
}

async function init() {
  initForm(onChange);
  initShare();
  dom.tabEdit.addEventListener("click", () => { if (dom.editPane.hidden) showTab("edit"); });
  dom.tabPreview.addEventListener("click", () => { if (dom.previewPane.hidden) showTab("preview"); });

  // 預覽裡的連結不要真的開新分頁，避免編輯到一半被帶走。
  dom.previewCard.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) event.preventDefault();
  });

  // 登入載入資料、登出清空時，整份內容會被換掉：重畫表單與預覽。
  await initCloudUi(() => {
    renderForm();
    renderPreview();
  });
}

init().catch((err) => {
  console.error(err);
  toast("製作端載入失敗：" + (err && err.message ? err.message : "請重新整理。"), 8000);
});
