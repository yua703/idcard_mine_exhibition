/**
 * 個人頁上的聯絡方式：正規化、產生安全網址、組成 vCard。
 *
 * 這些函式刻意保持純函式（不碰 DOM），因為製作端、觀看端與 Node 測試
 * 都要用同一套規則。任何要放進 `href` 的網址都必須先經過
 * `isSafeHttpUrl()`，避免使用者貼上的 `javascript:` / `data:` 變成
 * 可點的連結；vCard 的文字也要轉義，避免姓名裡的換行被解讀成額外欄位。
 */
import { SOCIAL_PLATFORMS } from "../config.js";
import { isHttpUrl, normalizeHttpUrl } from "../utils/format.js";

// 單一帳號的長度上限；與製作端輸入框的 maxlength 一致。
const MAX_ACCOUNT = 120;
// 每個平台最多一筆，所以社群連結的上限就是平台數量。
const MAX_LINKS = SOCIAL_PLATFORMS.length;
// 個人頁上最多顯示幾個聯絡按鈕（社群 + 電話 + Email）。
const MAX_ACTIONS = MAX_LINKS + 2;

function platformById(id) {
  return SOCIAL_PLATFORMS.find((platform) => platform.id === id) || null;
}

/**
 * 判斷網址是否為安全的 http(s)。
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSafeHttpUrl(value) {
  return isHttpUrl(value);
}

/**
 * 把任意輸入正規化成清單。
 * 非陣列一律視為空；未知平台、空白帳號與重複平台都會被丟掉，
 * 這樣舊資料或手動改壞的 manifest 也不會讓觀看端炸掉。
 *
 * @param {unknown} value
 * @returns {Array<{ platform: string, account: string }>}
 */
export function normalizeLinks(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const links = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const platform = typeof item.platform === "string" ? item.platform : "";
    const account = typeof item.account === "string" ? item.account.trim() : "";
    if (!account || seen.has(platform) || !platformById(platform)) continue;
    // 壞掉的網址（javascript:、只有空白…）在這裡就丟掉，不寫進資料庫。
    const link = { platform, account: account.slice(0, MAX_ACCOUNT) };
    if (!isUsableLink(link)) continue;
    seen.add(platform);
    links.push(link);
    if (links.length >= MAX_LINKS) break;
  }
  return links;
}

/**
 * 取得某個平台要顯示的名稱；未知平台回空字串。
 *
 * @param {{ platform: string }} link
 * @returns {string}
 */
export function contactLabel(link) {
  const platform = platformById(link && link.platform);
  return platform ? platform.label : "";
}

/**
 * 把「帳號或網址」轉成可點擊的網址。
 * - 貼完整 http(s) 網址：直接使用。
 * - 只填帳號：用平台前綴組成網址（`@linyi` → `https://instagram.com/linyi`）。
 * - 其他網站（custom）必須是完整網址。
 *
 * @param {{ platform: string, account: string }} link
 * @returns {string} 不安全或無法組成時回空字串。
 */
export function contactHref(link) {
  if (!link) return "";
  const account = String(link.account || "").trim();
  if (!account) return "";
  // 帶 scheme 但不是 http(s) 的輸入（javascript:、data:、mailto: …）一律視為
  // 壞資料，連存進資料庫都不必：它不可能變成可點的安全連結。
  if (/^[a-z][a-z0-9+.\-]*:/i.test(account) && !isSafeHttpUrl(account)) return "";
  if (isSafeHttpUrl(account)) return new URL(account).href;
  const platform = platformById(link.platform);
  if (!platform || !platform.httpPrefix) return "";
  const handle = account.replace(/^@+/, "").replace(/^\/+|\/+$/g, "").replace(/\s+/g, "-");
  if (!handle) return "";
  const href = platform.httpPrefix + encodeURIComponent(handle).replace(/%2F/gi, "/");
  return isSafeHttpUrl(href) ? href : "";
}

/**
 * 判斷一筆連結在名片上是否真的會產生按鈕。
 *
 * @param {unknown} link
 * @returns {boolean}
 */
export function isUsableLink(link) {
  return Boolean(link && contactHref(link));
}

/**
 * 個人頁上要顯示的聯絡按鈕：社群連結 → 電話 → Email。
 *
 * @param {object} profile
 * @returns {Array<{ kind: "link"|"call"|"mail", href: string, label: string, external: boolean }>}
 */
export function contactActions(profile = {}) {
  const actions = [];
  normalizeLinks(profile.links).forEach((link) => {
    const href = contactHref(link);
    if (!href) return;
    actions.push({ kind: "link", href, label: contactLabel(link), external: true });
  });

  const phone = String(profile.phone || "").replace(/\s+/g, "");
  if (phone) actions.push({ kind: "call", href: "tel:" + phone, label: "撥號", external: false });

  const email = String(profile.email || "").trim();
  if (email) actions.push({ kind: "mail", href: "mailto:" + email, label: "寄 Email", external: false });

  return actions.slice(0, MAX_ACTIONS);
}

/**
 * vCard 3.0 的文字转義：反斜線、換行、逗號與分號。
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeVCard(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * 下載用的檔名：去掉作業系統不允許的字元。
 *
 * @param {unknown} name
 * @returns {string} 例如 `林一.vcf`
 */
export function vCardFileName(name) {
  const base = String(name || "").trim() || "id-card";
  const safe = base
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return (safe || "id-card") + ".vcf";
}

/**
 * vCard 3.0 規定單行不超過 75 個字元，超過要折行（下一行以空白開頭）。
 * 只用在 base64 照片這種純 ASCII 的長行，避免切到中文字的多位元組。
 *
 * @param {string} line
 * @returns {string}
 */
function foldAscii(line) {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(" " + line.slice(i, i + 74));
  return parts.join("\r\n");
}

/**
 * 產生 vCard 3.0 內容（每行以 \r\n 結尾）。
 * `FN` 優先使用姓名，沒有姓名時用公司，兩者皆空才用 `ID Card`；
 * 自我介紹與擅長項目放進 `NOTE`，社群連結以 `X-SOCIALPROFILE` 附上；
 * 有照片時以 base64 JPEG 放進 `PHOTO`，存進通訊錄後就有大頭貼。
 *
 * @param {object} profile
 * @param {{ photoBase64?: string, pageUrl?: string }} [options]
 * @returns {string}
 */
export function toVCard(profile = {}, options = {}) {
  const name = String(profile.name || "").trim();
  const company = String(profile.company || "").trim();
  const display = name || company || "ID Card";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "N:" + escapeVCard(name),
    "FN:" + escapeVCard(display)
  ];

  const title = String(profile.title || "").trim();
  if (title) lines.push("TITLE:" + escapeVCard(title));
  if (company) lines.push("ORG:" + escapeVCard(company));

  const phone = String(profile.phone || "").replace(/[^\d+()\-]/g, "");
  if (phone) lines.push("TEL;TYPE=CELL:" + phone);

  const email = String(profile.email || "").trim();
  if (email) lines.push("EMAIL;TYPE=INTERNET:" + escapeVCard(email));

  // 網站欄位常常只填 `example.com`；補成 https 後才放進 vCard，
  // 否則通訊錄 App 會顯示一個點不開的網址。
  const website = normalizeHttpUrl(profile.website);
  if (website) lines.push("URL:" + escapeVCard(website));

  normalizeLinks(profile.links).forEach((link) => {
    const href = contactHref(link);
    if (href) lines.push("X-SOCIALPROFILE;TYPE=" + link.platform + ":" + escapeVCard(href));
  });

  const note = [];
  const bio = String(profile.bio || "").trim();
  if (bio) note.push(bio);
  const skills = Array.isArray(profile.skills) ? profile.skills.filter((item) => typeof item === "string" && item.trim()) : [];
  if (skills.length) note.push("擅長：" + skills.join("、"));
  const pageUrl = normalizeHttpUrl(options.pageUrl);
  if (pageUrl) note.push(pageUrl);
  if (note.length) lines.push("NOTE:" + escapeVCard(note.join("\n")));

  const photo = String(options.photoBase64 || "").replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/]+=*$/.test(photo)) lines.push(foldAscii("PHOTO;ENCODING=b;TYPE=JPEG:" + photo));

  lines.push("END:VCARD");
  return lines.join("\r\n") + "\r\n";
}
