/**
 * 個人頁資料正規化、雲端資料列與發布快照的純函式測試。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProfile, normalizeSkills, hasProfileContent, initialsOf } from "../js/shared/profile.js";
import { toCardRow, toManifest, draftPhotoPath, publishedPhotoPath } from "../js/studio/cloud.js";
import { normalizeManifest, isCardCode, viewerUrl, DEMO_MANIFEST } from "../js/viewer/manifest.js";
import { squareCrop } from "../js/studio/photo.js";

test("normalizeProfile 只留字串欄位並截到上限", () => {
  const p = normalizeProfile({ name: "  林一  ", title: 42, bio: "a\r\n\r\n\r\n\r\nb", extra: "x", phone: "0912" });
  assert.equal(p.name, "林一");
  assert.equal(p.title, "");
  assert.equal(p.bio, "a\n\nb");
  assert.equal(p.phone, "0912");
  assert.equal("extra" in p, false);
  assert.equal(normalizeProfile({ bio: "x".repeat(500) }).bio.length, 300);
});

test("normalizeProfile 對壞輸入回空白預設值", () => {
  for (const raw of [null, undefined, "string", 3]) {
    const p = normalizeProfile(raw);
    assert.equal(p.name, "");
    assert.deepEqual(p.skills, []);
    assert.deepEqual(p.links, []);
  }
});

test("normalizeSkills 去空白、去重複、限 8 項與 16 字", () => {
  assert.deepEqual(normalizeSkills([" UI ", "ui", "", 3, "插畫"]), ["UI", "插畫"]);
  assert.equal(normalizeSkills(Array.from({ length: 12 }, (_, i) => "s" + i)).length, 8);
  assert.equal(normalizeSkills(["x".repeat(30)])[0].length, 16);
  assert.deepEqual(normalizeSkills("UI"), []);
});

test("hasProfileContent 判斷是否有填任何東西", () => {
  assert.equal(hasProfileContent({}), false);
  assert.equal(hasProfileContent({ name: "   " }), false);
  assert.equal(hasProfileContent({ skills: ["UI"] }), true);
});

test("initialsOf 中文取第一字，英文取兩個首字母", () => {
  assert.equal(initialsOf("林一"), "林");
  assert.equal(initialsOf("ada lovelace"), "AL");
  assert.equal(initialsOf(""), "ID");
});

test("toCardRow 清掉 AR 欄位並記錄草稿照片路徑", () => {
  const row = toCardRow({ profile: { name: "林一", skills: ["UI"] }, photoPath: draftPhotoPath("u1") });
  assert.equal(row.profile.photoPath, "u1/draft/photo.jpg");
  assert.deepEqual(row.targets, []);
  assert.equal(row.mind_path, null);
  assert.equal(toCardRow({ profile: {}, photoPath: "" }).profile.photoPath, null);
});

test("發布快照可以被觀看端讀回來", () => {
  const manifest = toManifest({ profile: { name: "林一", links: [{ platform: "line", account: "linyi" }] }, photoUrl: "https://x.supabase.co/p.jpg" });
  const back = normalizeManifest(manifest);
  assert.equal(back.profile.name, "林一");
  assert.equal(back.photoUrl, "https://x.supabase.co/p.jpg");
  assert.equal(back.profile.links.length, 1);
  assert.equal(publishedPhotoPath("u1", 3), "u1/published/3/photo.jpg");
});

test("觀看端不接受非 http(s) 的照片網址，舊版 AR 名片也讀得進來", () => {
  assert.equal(normalizeManifest({ profile: {}, photo: "javascript:alert(1)" }).photoUrl, "");
  const old = normalizeManifest({ version: 1, profile: { name: "舊", company: "A" }, targets: [{}], mind: "x" });
  assert.equal(old.profile.name, "舊");
  assert.equal(old.photoUrl, "");
  assert.throws(() => normalizeManifest(null), /格式不正確/);
});

test("名片代碼是 8 碼小寫英數", () => {
  assert.equal(isCardCode("k7m2p9qd"), true);
  assert.equal(isCardCode("demo"), false);
  assert.equal(normalizeManifest(DEMO_MANIFEST).profile.skills.length > 0, true);
});

test("squareCrop 置中裁切，直式照片偏上", () => {
  assert.deepEqual(squareCrop(1000, 600), { sx: 200, sy: 0, side: 600 });
  assert.deepEqual(squareCrop(600, 1000), { sx: 0, sy: 120, side: 600 });
});

test("viewerUrl 產生寫進 NFC 的完整網址", () => {
  assert.equal(viewerUrl("k7m2p9qd", "https://yukauchi0v0.github.io/ID-Card/studio.html?x=1"),
    "https://yukauchi0v0.github.io/ID-Card/viewer.html?card=k7m2p9qd");
  assert.equal(viewerUrl("", "https://a.b/"), "");
});

test("isLocalUrl 認得本機網址，正式網址不算", async () => {
  const { isLocalUrl } = await import("../js/viewer/manifest.js");
  for (const u of ["http://127.0.0.1:5500/viewer.html?card=a", "http://localhost:8767/", "http://192.168.1.20:5500/", "http://10.0.0.5/"]) {
    assert.equal(isLocalUrl(u), true, u);
  }
  for (const u of ["https://id-card.vercel.app/viewer.html?card=a", "https://yukauchi0v0.github.io/ID-Card/viewer.html"]) {
    assert.equal(isLocalUrl(u), false, u);
  }
});

test("viewerUrl 有給正式網址時，不管目前在哪都用正式網址", () => {
  assert.equal(viewerUrl("k7m2p9qd", "https://id-card.vercel.app/"), "https://id-card.vercel.app/viewer.html?card=k7m2p9qd");
});
