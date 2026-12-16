/**
 * 發布完成面板：專屬網址、複製、寫入 NFC 的步驟，以及備用的 QR。
 */
import { studioState } from "./state.js";
import { studioDom as dom } from "./dom.js";
import { toast } from "../shared/toast.js";
import { isLocalUrl, viewerUrl } from "../viewer/manifest.js";

export { isLocalUrl, viewerUrl };

/** 複製文字；不支援 clipboard 時退回選取，讓使用者自己按複製。 */
export async function copyText(value, fallbackInput) {
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("clipboard unavailable");
    await navigator.clipboard.writeText(value);
    toast("已複製網址。");
  } catch (err) {
    if (fallbackInput) {
      fallbackInput.focus();
      fallbackInput.select();
    }
    toast("請長按或按 Ctrl/Cmd+C 複製網址。", 4200);
  }
}

function renderQr(url) {
  dom.shareQr.replaceChildren();
  if (!window.qrcode) {
    dom.shareQr.textContent = "QR 元件沒有載入，請直接複製網址。";
    return;
  }
  const qr = window.qrcode(0, "M");
  qr.addData(url);
  qr.make();
  dom.shareQr.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2 });
}

function closeShare() {
  dom.shareOverlay.hidden = true;
  dom.publishBtn.focus();
}

/** 發布成功後打開面板。 */
export function openShare() {
  const url = viewerUrl(studioState.cardCode);
  if (!url) return;
  dom.shareUrl.value = url;
  // 本機網址：手機與 NFC 都打不開，明顯提醒，避免寫進吊牌。
  dom.shareLocalWarn.hidden = !isLocalUrl(url);
  dom.shareOpen.href = url;
  renderQr(url);
  dom.shareOverlay.hidden = false;
  dom.shareCopy.focus();
}

/** 綁定面板事件；由 main.js 呼叫一次。 */
export function initShare() {
  dom.shareClose.addEventListener("click", closeShare);
  dom.shareOverlay.addEventListener("click", (event) => {
    if (event.target === dom.shareOverlay) closeShare();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dom.shareOverlay.hidden) closeShare();
  });
  dom.shareCopy.addEventListener("click", () => copyText(dom.shareUrl.value, dom.shareUrl));
  dom.shareQrDownload.addEventListener("click", () => {
    const svg = dom.shareQr.querySelector("svg");
    if (!svg) return;
    // 直接輸出 SVG，印在吊牌或海報上邊緣都不會糊。
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "id-card-" + studioState.cardCode + "-qr.svg";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
}
