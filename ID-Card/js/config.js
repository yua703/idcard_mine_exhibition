/**
 * 全站共用常數。
 *
 * 只放「資料」與「預設值」，不碰 DOM。製作端（studio）、觀看端（viewer）
 * 與 Node 測試都從這裡取得同一套規則。
 */

// 本機暫存（未登入也能接著編輯）。只存在使用者自己的瀏覽器。
export const LOCAL_DRAFT_KEY = "id-card-profile-draft";

// 欄位長度上限；HTML 的 maxlength 與資料正規化都用這組數字。
export const LIMITS = {
  name: 40,
  title: 60,
  company: 60,
  bio: 300,
  skill: 16,
  skills: 8,
  phone: 30,
  email: 120,
  website: 200
};

// 大頭照：上傳後在瀏覽器裁成正方形並壓縮，雲端只存這一張小圖。
export const PHOTO = {
  size: 720,            // 輸出邊長（px）
  quality: 0.86,        // JPEG 品質
  maxInputBytes: 15 * 1024 * 1024
};

// 個人頁資料的空白預設值。
// links 是社群聯絡方式（`[{ platform, account }]`），skills 是擅長項目標籤。
export const DEFAULT_PROFILE = {
  name: "",
  title: "",
  company: "",
  bio: "",
  skills: [],
  phone: "",
  email: "",
  website: "",
  links: []
};

// 社群平台。
// - `httpPrefix` 讓「只填帳號」也能組成合法網址（空字串代表必須貼完整網址）。
// - `match` 只做文件用途，說明這個平台通常對應哪個網域。
// 新增平台時只要加在這裡，製作端的勾選列與觀看端的按鈕都會自動出現。
export const SOCIAL_PLATFORMS = [
  { id: "line", label: "LINE", placeholder: "LINE ID 或加好友連結", httpPrefix: "https://line.me/R/ti/p/~" },
  { id: "instagram", label: "Instagram", placeholder: "帳號或網址", match: ["instagram.com"], httpPrefix: "https://instagram.com/" },
  { id: "threads", label: "Threads", placeholder: "帳號或網址", match: ["threads.net"], httpPrefix: "https://threads.net/@" },
  { id: "facebook", label: "Facebook", placeholder: "帳號或網址", match: ["facebook.com"], httpPrefix: "https://facebook.com/" },
  { id: "x", label: "X", placeholder: "帳號或網址", match: ["x.com", "twitter.com"], httpPrefix: "https://x.com/" },
  { id: "linkedin", label: "LinkedIn", placeholder: "帳號或網址", match: ["linkedin.com"], httpPrefix: "https://linkedin.com/in/" },
  { id: "github", label: "GitHub", placeholder: "帳號或網址", match: ["github.com"], httpPrefix: "https://github.com/" },
  { id: "behance", label: "Behance", placeholder: "帳號或網址", match: ["behance.net"], httpPrefix: "https://www.behance.net/" },
  { id: "custom", label: "其他網站", placeholder: "完整網址 https://", httpPrefix: "" }
];
