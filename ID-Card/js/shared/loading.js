/**
 * 載入中提示：畫面最上方的藍色進度條 + 按鈕轉圈。
 *
 * 用計數器管理：同時有好幾件事在跑時，全部結束進度條才消失。
 * 超過 8 秒還沒跑完，會提示「網路比較慢」，讓人知道不是當掉。
 */
import { toast } from "./toast.js";

let count = 0;
let slowTimer = null;

function bar() {
  let node = document.getElementById("loadingBar");
  if (!node) {
    node = document.createElement("div");
    node.id = "loadingBar";
    node.className = "loading-bar";
    node.setAttribute("role", "progressbar");
    node.setAttribute("aria-label", "處理中");
    node.hidden = true;
    document.body.prepend(node);
  }
  return node;
}

/** 開始一件「處理中」的事；回傳的函式呼叫後代表結束。 */
export function startLoading() {
  count += 1;
  bar().hidden = false;
  document.body.classList.add("is-loading");
  if (count === 1) {
    window.clearTimeout(slowTimer);
    slowTimer = window.setTimeout(() => {
      if (count > 0) toast("還在處理中，網路可能比較慢，請稍等…", 4000);
    }, 8000);
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    count = Math.max(0, count - 1);
    if (count === 0) {
      bar().hidden = true;
      document.body.classList.remove("is-loading");
      window.clearTimeout(slowTimer);
    }
  };
}

/**
 * 包住一個非同步工作：期間顯示進度條，按鈕變成轉圈 + 文字並鎖住。
 *
 * @template T
 * @param {() => Promise<T>} task
 * @param {{ button?: HTMLButtonElement|null, label?: string }} [options]
 * @returns {Promise<T>}
 */
export async function withLoading(task, { button = null, label = "" } = {}) {
  const stop = startLoading();
  const original = button ? button.innerHTML : "";
  if (button) {
    button.disabled = true;
    button.classList.add("is-loading");
    if (label) button.textContent = label;
  }
  try {
    return await task();
  } finally {
    stop();
    if (button) {
      button.disabled = false;
      button.classList.remove("is-loading");
      button.innerHTML = original;
    }
  }
}
