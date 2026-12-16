/**
 * 全站共用的小型提示訊息。
 *
 * 頁面裡沒有 `#toast` 時會自動建立一個，所以任何頁面都能直接呼叫。
 */
let timer = null;
let hideTimer = null;

function toastEl() {
  let node = document.getElementById("toast");
  if (!node) {
    node = document.createElement("div");
    node.id = "toast";
    node.className = "toast";
    node.hidden = true;
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    document.body.appendChild(node);
  }
  return node;
}

/**
 * 顯示一則 toast；新的訊息會蓋掉上一則。
 *
 * @param {string} message 要顯示的文字。
 * @param {number} [duration] 停留毫秒數，預設 3600。
 */
export function toast(message, duration = 3600) {
  const node = toastEl();
  window.clearTimeout(timer);
  window.clearTimeout(hideTimer);
  node.textContent = message;
  node.hidden = false;
  node.classList.remove("show");
  requestAnimationFrame(() => node.classList.add("show"));
  timer = window.setTimeout(() => {
    node.classList.remove("show");
    hideTimer = window.setTimeout(() => { node.hidden = true; }, 220);
  }, duration);
}
