# idcard_mine_exhibition

北科大互動設計系 113 級期末專題成果展「NOW [  ] HERE」— 第 18 組 ID Card 的網頁。

| 資料夾 | 內容 |
| --- | --- |
| `ID-Card/` | NFC 個人頁：製作端 `studio.html`、個人頁 `viewer.html?card=<代碼>`（後端 Supabase） |
| `ID-Card/expo/` | 展場網頁 NOW [  ] HERE（獨立資料夾，可單獨部署） |
| `ID-Card-ARweb/` | 舊版 AR 名片，留存紀錄用 |

## Vercel 部署

同一個 GitHub 專案在 Vercel 匯入兩次，Framework Preset 都選 **Other**：

| Vercel 專案 | Root Directory | 用途 |
| --- | --- | --- |
| 個人頁 | `ID-Card` | `https://<專案名>.vercel.app/studio.html` |
| 展場 | `ID-Card/expo` | `https://<專案名>.vercel.app/` |

部署後：

1. 把個人頁網址填進 `ID-Card/js/config.public.js` 的 `PUBLIC_SITE_URL`（結尾要有 `/`）。
2. Supabase → Authentication → URL Configuration：Site URL 與 Redirect URLs 加上個人頁網址。

細節見 `ID-Card/README.md`。
