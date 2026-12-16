/**
 * 觀看端入口：別人感應 NFC 吊牌後打開的個人頁。
 *
 * 流程：讀 `?card=` → 向雲端取最新發布的個人頁 → 畫出卡片 → 綁定
 * 「存進通訊錄」與「分享」。任何錯誤都顯示在錯誤卡上，不會留白。
 */
import { resolveManifest } from "./manifest.js";
import { preloadPhoto, saveContact, shareCard } from "./contact.js";
import { renderProfileCard } from "../shared/profile-card.js";

const root = document.getElementById("viewerCard");
const loading = document.getElementById("viewerLoading");
const errorCard = document.getElementById("viewerError");
const errorMsg = document.getElementById("viewerErrorMsg");

function showError(message) {
  loading.hidden = true;
  root.hidden = true;
  errorCard.hidden = false;
  errorMsg.textContent = message;
}

async function init() {
  const param = new URLSearchParams(window.location.search).get("card");
  const { profile, photoUrl } = await resolveManifest(param);

  const { saveBtn, shareBtn, tip } = renderProfileCard(root, profile, { photoUrl, withActions: true });
  document.title = profile.name ? profile.name + " · ID Card" : "ID Card";
  loading.hidden = true;
  root.hidden = false;

  preloadPhoto(photoUrl);

  const showTip = (message) => {
    tip.textContent = message;
    tip.hidden = false;
  };
  saveBtn.addEventListener("click", () => saveContact(profile));
  shareBtn.addEventListener("click", () => shareCard(profile, showTip));
}

init().catch((err) => {
  showError(err && err.message ? err.message : "無法載入這張名片，請重新整理再試。");
});
