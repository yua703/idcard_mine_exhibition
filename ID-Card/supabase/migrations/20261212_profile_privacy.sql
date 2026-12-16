-- 2026-12-12 改成 NFC 個人頁後的隱私修正
--
-- AR 版本為了「同一組卡蓋圖跨帳號沿用草稿」，讓所有登入者都能查到別人的
-- cards 草稿列（"cards select by signature"）。改成個人頁之後，草稿裡有
-- 電話、Email 等還沒發布的資料，這個政策就不該存在了。
--
-- 拿掉之後，每個人只看得到自己的草稿；別人只能透過 get_public_card()
-- 讀到「已發布」的內容。這份檔案可以重複執行。

drop policy if exists "cards select by signature" on public.cards;
drop index if exists public.cards_signature_idx;
