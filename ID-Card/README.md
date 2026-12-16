# ID Card · NFC 個人頁

展場吊牌用的個人介紹頁。每個人在製作端填好照片、介紹、擅長與聯絡方式，
發布後得到一個固定不變的專屬網址；把網址寫進 NFC 吊牌，別人一感應就能
認識他、點按鈕聯絡，或一鍵存進通訊錄。

**Live：** https://yukauchi0v0.github.io/ID-Card/

## 三個頁面

| 頁面 | 用途 |
| --- | --- |
| `/` | 直接轉到製作端 |
| `/studio.html` | 製作端：先登入，再填寫、預覽、存到雲端、發布、取得網址與 QR |
| `/viewer.html?card=<8 碼代碼>` | 個人頁：感應吊牌後看到的頁面（`?card=demo` 是範例） |
| `/expo/` | 展場網頁 NOW [  ] HERE（獨立資料夾，可單獨部署） |

## 展場網頁怎麼改內容

展場網頁在 `expo/` 資料夾，自己有圖片、字型與程式，不依賴外層檔案。所有文字都在 `expo/js/data.js`：

- 各組：在 `GROUPS` 裡找到那一組，填 `name`（作品名稱）與 `url`（作品頁網址）。沒填網址會顯示「尚未公開」。
- 老師：在 `PEOPLE` 補 `role`（評審／指導老師）、`intro`（介紹）、`photo`（照片，放在 `expo/images/`，例如 `images/teacher-han.webp`）。
- 首屏橫幅：把圖存成 `expo/images/banner.webp`，再把 `expo/index.html` 裡橫幅的 `poster.webp` 改成 `banner.webp`。
- 攤位位置（`booth`）是從平面圖量出來的，不用改。

### 用 Vercel 部署展場網頁

同一個 GitHub 專案可以在 Vercel 開兩個專案：

| Vercel 專案 | Root Directory | 網址 |
| --- | --- | --- |
| 個人頁 | （留空，根目錄） | `xxx.vercel.app/studio.html`、`/viewer.html?card=…` |
| 展場 | `expo` | `yyy.vercel.app/`（直接就是展場首頁） |

只用一個 Vercel 專案也可以，展場網址就是 `xxx.vercel.app/expo/`。

## 使用流程

1. 打開網站就是製作端，先登入（第一次用請註冊）；登入成功才會出現編輯畫面。
2. 填「01 照片與基本資料」「02 自我介紹與擅長」「03 聯絡方式」；上方切到「預覽」看別人會看到的樣子。
3. 按「發布」，得到 `viewer.html?card=<代碼>`。
4. 用手機 App **NFC Tools** →「寫入」→「新增記錄」→「網址／URL」→ 貼上網址 → 靠近吊牌寫入。
5. 之後改內容再按一次「發布」即可；代碼不會變，吊牌不用重寫。

個人頁上的「存進通訊錄」會下載 `.vcf`，包含姓名、職稱、單位、電話、Email、網站、
社群連結、自我介紹與擅長（放在備註），以及大頭照。

## 技術

- 原生 ES Modules，不需要 build step；GitHub Pages 直接部署 `main`。
- 照片在瀏覽器裡裁成 720×720 JPEG 再上傳（約 100 KB）。
- 雲端：Supabase（登入、草稿、發布快照、照片）。設定見 `supabase/README.md`。
- `vendor/`：`supabase-js`、`qrcode-generator`，不依賴 CDN。

## 專案結構

```text
index.html（轉址）/ studio.html / viewer.html
styles/
  tokens.css         色票、字型、陰影、像素方塊
  base.css           reset、方格底紋
  components.css     按鈕、標籤、欄位、遮罩、toast、loading
  profile-card.css   個人頁卡片（觀看端與預覽共用）
  studio.css / viewer.css   各頁入口（@import + 該頁版面）
js/
  config.js          欄位上限、照片尺寸、社群平台清單
  config.public.js   Supabase URL 與 publishable key（可公開）
  shared/
    profile.js       資料正規化（三端共用）
    profile-card.js  畫出個人頁卡片（觀看端與預覽共用）
    social.js        社群連結安全網址、vCard
    supabase.js      Supabase client
    toast.js
  studio/
    main.js          入口：本機暫存 → 表單 → 帳號
    form.js          欄位、擅長標籤、社群勾選、照片上傳
    photo.js         照片裁切壓縮
    local.js         本機暫存（localStorage）
    cloud.js         草稿存檔、發布（資料層）
    cloud-ui.js      帳號面板、存檔、發布（畫面層）
    auth.js          登入／註冊／magic link
    share.js         發布完成面板、QR
    state.js / dom.js
  viewer/
    main.js          入口
    manifest.js      讀取已發布資料、代碼驗證、專屬網址
    contact.js       存進通訊錄、分享
  utils/format.js
supabase/            資料表、RLS、Storage 政策
tests/               node --test
```

## 本機預覽

```bash
python -m http.server 8767
```

開 http://127.0.0.1:8767/ 。不要用 `file://` 直接開（ES Modules 需要伺服器）。
本機測試登入時，記得在 Supabase 的 Redirect URLs 加上 `http://localhost:8767/studio.html`。

## 測試

```bash
npm.cmd test      # Windows PowerShell
npm test
```

## 從 AR 名片改版

- 移除 A-Frame、MindAR、卡蓋辨識、編譯、卡片包匯出與相關樣式。
- 保留 Supabase 登入、雲端草稿、8 碼代碼、發布版本與 Storage，資料表結構不變。
- 舊的 AR 名片代碼仍然打得開：會顯示姓名、職稱與聯絡方式。
- 請在 Supabase SQL Editor 執行 `supabase/migrations/20261212_profile_privacy.sql`，
  讓每個人只看得到自己的草稿。

## 登入問題

- 之前用「登入連結」（收信點連結）建立的帳號沒有密碼。請在登入畫面按「忘記密碼／沒設過密碼？」收信登入，
  再到「04 專屬網址與帳號」設定密碼，之後就能用密碼登入。
- 在自己電腦測試（`127.0.0.1`）時，登入連結要能回到本機，需要在 Supabase → Authentication → URL Configuration →
  Redirect URLs 加上本機網址，例如 `http://127.0.0.1:5500/studio.html`（VS Code Live Server）。
- 登出會清空畫面與這台裝置的暫存，同一台裝置換人登入看不到上一個人的資料。
