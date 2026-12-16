/**
 * 展場網頁自己的小工具（這個資料夾要能單獨部署，所以不引用外層的檔案）。
 */

/**
 * 判斷字串是不是安全的 http(s) 網址；放進連結前都要先過這關，
 * 避免 `javascript:` 之類的內容變成可點的連結。
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isHttpUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch (err) {
    return false;
  }
}

/**
 * 距離開展還有幾天（以台北日期計）。開展當天回 0，之後回負數。
 *
 * @param {Date} now
 * @param {string} openDate 例如 "2027-01-07"
 * @returns {number}
 */
export function daysUntil(now, openDate) {
  // en-CA 的日期格式剛好是 YYYY-MM-DD；兩邊都當 UTC 午夜解析，相減就是整天數。
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(now);
  return Math.round((Date.parse(openDate) - Date.parse(today)) / 86400000);
}
