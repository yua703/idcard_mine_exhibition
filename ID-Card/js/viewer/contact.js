/**
 * 觀看端的兩個動作：存進通訊錄（vCard）與分享。
 *
 * iOS Safari 的限制：`navigator.share()` 與下載都必須在使用者手勢中
 * 「直接」執行，一旦先 await 其他 Promise，Safari 會判定不是手勢而擋下。
 * 所以照片在頁面載入時就先轉好 base64，按鈕按下去時不再做任何非同步工作。
 */
import { toVCard, vCardFileName } from "../shared/social.js";

let photoBase64 = "";

/**
 * 預先把照片轉成 base64，之後存通訊錄時一起帶進 vCard。
 * 失敗（跨網域、離線）就略過，通訊錄只是少一張大頭貼。
 *
 * @param {string} photoUrl
 */
export async function preloadPhoto(photoUrl) {
  if (!photoUrl) return;
  try {
    const response = await fetch(photoUrl, { mode: "cors" });
    if (!response.ok) return;
    const blob = await response.blob();
    if (!/^image\/jpe?g$/i.test(blob.type) || blob.size > 400 * 1024) return;
    photoBase64 = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    photoBase64 = "";
  }
}

/**
 * 下載 vCard：用 Blob + 暫時的 <a download>，不離開個人頁。
 *
 * @param {object} profile
 */
export function saveContact(profile) {
  const card = toVCard(profile, { photoBase64, pageUrl: window.location.href });
  const blob = new Blob([card], { type: "text/vcard;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = vCardFileName(profile.name);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // 立刻 revoke 會讓部分瀏覽器（Safari）來不及開始下載，延後釋放。
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * 分享目前網址。
 * 有 `navigator.share` 就直接分享；不支援或失敗時改成複製連結。
 *
 * @param {object} profile
 * @param {(message: string) => void} showTip
 */
export async function shareCard(profile, showTip) {
  const url = window.location.href;
  const title = profile.name ? profile.name + " 的個人頁" : "ID Card";

  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      // AbortError 代表使用者自己取消，不需要再跳出複製。
      if (err && err.name === "AbortError") return;
    }
  }

  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("no clipboard");
    await navigator.clipboard.writeText(url);
    showTip("已複製連結，貼給朋友就能打開。");
  } catch (err) {
    showTip("無法自動複製，請長按網址列複製：" + url);
  }
}
