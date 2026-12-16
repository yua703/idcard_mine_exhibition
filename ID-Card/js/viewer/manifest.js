/**
 * 觀看端：讀取並驗證已發布的個人頁。
 *
 * 網址格式：`viewer.html?card=<8 碼代碼>`。這個網址就是寫進 NFC 吊牌的內容；
 * 代碼由資料庫產生、永遠不變，重新發布只會更新內容，不必重寫吊牌。
 *
 * `?card=demo` 會顯示一張內建的範例，方便不連線時檢查版面。
 */
import { getClient } from "../shared/supabase.js";
import { normalizeProfile } from "../shared/profile.js";
import { isHttpUrl } from "../utils/format.js";
import { PUBLIC_SITE_URL } from "../config.public.js";

// 資料庫產生的名片代碼：8 碼、小寫英數（排除容易混淆的 0/1/l/o）。
const CARD_CODE = /^[a-z0-9]{8}$/;

/**
 * 判斷 `?card=` 的值是不是雲端名片代碼。
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isCardCode(value) {
  return typeof value === "string" && CARD_CODE.test(value);
}

/**
 * 個人頁的完整網址（就是要寫進 NFC 的內容）。
 * 有設定 PUBLIC_SITE_URL 時一律用正式網址，避免在本機測試時產生手機打不開的連結。
 *
 * @param {string} code 8 碼名片代碼
 * @param {string} [base] 網站網址；預設是 PUBLIC_SITE_URL，沒設定才用目前頁面
 * @returns {string} 沒有代碼時回空字串
 */
export function viewerUrl(code, base = PUBLIC_SITE_URL || (globalThis.location ? globalThis.location.href : "")) {
  if (!code || !base) return "";
  const url = new URL("viewer.html", base);
  url.search = "?card=" + encodeURIComponent(code);
  return url.href;
}

/**
 * 網址是不是只有這台電腦（或同一個 Wi-Fi）才打得開的本機網址。
 * 這種網址寫進 NFC，別人的手機一定打不開。
 *
 * @param {string} href
 * @returns {boolean}
 */
export function isLocalUrl(href) {
  try {
    const host = new URL(href).hostname;
    return host === "localhost" || host === "0.0.0.0" || host === "[::1]" || host.endsWith(".local") ||
      /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  } catch (err) {
    return false;
  }
}

/**
 * 把資料庫裡的 manifest 整理成觀看端使用的格式。
 * 照片只接受 http(s) 網址；其他 scheme 一律當作沒有照片。
 *
 * @param {unknown} raw
 * @returns {{ profile: object, photoUrl: string }}
 */
export function normalizeManifest(raw) {
  if (!raw || typeof raw !== "object") throw new Error("名片資料格式不正確。");
  const photo = typeof raw.photo === "string" && isHttpUrl(raw.photo) ? raw.photo : "";
  return { profile: normalizeProfile(raw.profile), photoUrl: photo };
}

/** 內建範例：讓設計檢查不需要先登入、發布。 */
export const DEMO_MANIFEST = {
  version: 2,
  photo: "",
  profile: {
    name: "林一",
    title: "互動設計 / 視覺",
    company: "國立○○大學 · 畢業展 2026",
    bio: "喜歡把介面做成可以觸摸的東西。這次展出的作品是一組用 NFC 吊牌串起來的互動裝置，歡迎來攤位找我聊聊。",
    skills: ["UI / UX", "互動裝置", "插畫", "動態設計", "p5.js"],
    phone: "0912 345 678",
    email: "hello@example.com",
    website: "example.com",
    links: [
      { platform: "line", account: "linyi" },
      { platform: "instagram", account: "linyi.design" },
      { platform: "behance", account: "linyi" }
    ]
  }
};

/**
 * 依 `?card=` 讀取已發布的個人頁。
 *
 * 只呼叫 `get_public_card` 這個 security definer 函式：它只回傳最新一版，
 * 未發布或代碼不存在都回 null。資料表本身受 RLS 保護，觀看端不直接查表。
 *
 * @param {string|null} param
 * @returns {Promise<{ profile: object, photoUrl: string }>}
 */
export async function resolveManifest(param) {
  if (param === "demo") return normalizeManifest(DEMO_MANIFEST);
  if (!param) throw new Error("這個連結沒有帶名片代碼。請重新感應吊牌，或向對方要完整連結。");
  if (!isCardCode(param)) throw new Error("名片代碼格式不正確。");
  const client = getClient();
  if (!client) throw new Error("雲端服務沒有載入，請重新整理頁面。");
  const { data, error } = await client.rpc("get_public_card", { p_code: param });
  if (error) throw new Error("讀取名片失敗，請稍後再試。");
  if (!data) throw new Error("這張名片還沒有發布。");
  return normalizeManifest(data);
}
