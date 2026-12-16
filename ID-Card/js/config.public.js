/**
 * Supabase 連線設定。
 *
 * 這裡只能放「可以公開」的值：Project URL 與 publishable / anon key。
 * 絕對不要放 service_role key，那組金鑰能繞過所有權限，任何拿到它的人
 * 都能讀寫整份資料庫。
 *
 * 之後要搬到別的專案時，只需要換這個檔案，其他程式都從
 * `js/shared/supabase.js` 取得 client。
 */
export const SUPABASE_URL = "https://wvtkvtomfzhgmmlaxyuj.supabase.co";

// Publishable key：Supabase SDK 會自動帶上 Authorization header。
export const SUPABASE_KEY = "sb_publishable_xlh3Dj0Se4wcqSo5GA4dFQ_X34GUr4u";

// 正式網站的網址（網站上線後的網址，結尾要有 /）。
// 填了之後，不管在哪裡按「發布」，產生的專屬網址都會用這個開頭，
// 例如 "https://id-card-xxx.vercel.app/" → https://id-card-xxx.vercel.app/viewer.html?card=xxxxxxxx
// 留空就用目前打開的網址（在本機測試時會是 127.0.0.1，手機打不開）。
export const PUBLIC_SITE_URL = "https://nowhere-idcard.vercel.app/";
