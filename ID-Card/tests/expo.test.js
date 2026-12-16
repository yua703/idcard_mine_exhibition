/**
 * 展場網頁（expo/）的資料完整性與小工具。
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { CATEGORIES, EXPO, GROUPS, PEOPLE, SCHEDULE } from "../expo/js/data.js";
import { groupCode } from "../expo/js/main.js";
import { daysUntil, isHttpUrl } from "../expo/js/utils.js";

test("35 組、組號 1–35 不重複，分類都存在", () => {
  assert.equal(GROUPS.length, 35);
  assert.deepEqual(GROUPS.map((g) => g.id), Array.from({ length: 35 }, (_, i) => i + 1));
  const ids = new Set(CATEGORIES.map((c) => c.id));
  GROUPS.forEach((g) => assert.ok(ids.has(g.category), groupCode(g.id) + " 分類不存在"));
});

test("分類數量與平面圖一致：互動 10、快閃店 6、遊戲 19", () => {
  const count = (id) => GROUPS.filter((g) => g.category === id).length;
  assert.equal(count("interact"), 10);
  assert.equal(count("popup"), 6);
  assert.equal(count("play"), 19);
});

test("攤位座標都在圖片範圍內，也沒有特別標示的組別", () => {
  GROUPS.forEach((g) => {
    assert.ok(g.booth.x >= 0 && g.booth.x <= 90 && g.booth.y >= 0 && g.booth.y <= 94, groupCode(g.id));
    assert.equal("ours" in g, false);
  });
});

test("組號格式、網址檢查、倒數天數", () => {
  assert.equal(groupCode(1), "G01");
  assert.equal(groupCode(18), "G18");
  assert.equal(isHttpUrl("https://example.com"), true);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
  assert.equal(daysUntil(new Date("2026-12-12T09:00:00Z"), EXPO.openDate), 26);
  assert.equal(daysUntil(new Date("2027-01-06T17:00:00Z"), EXPO.openDate), 0);
  assert.ok(daysUntil(new Date("2027-01-08T04:00:00Z"), EXPO.openDate) < 0);
});

test("時程 3 段、老師 5 位", () => {
  assert.equal(SCHEDULE.length, 3);
  assert.equal(PEOPLE.length, 5);
});

// expo/ 要能單獨部署（Vercel Root Directory = expo），所以不能引用資料夾外的檔案。
test("expo 資料夾自給自足，不引用外層檔案、不載入 Supabase", async () => {
  const files = ["expo/index.html", "expo/css/style.css", ...(await readdir("expo/js")).map((f) => "expo/js/" + f)];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.equal(/supabase/i.test(source), false, file + " 載入了 Supabase");
    const refs = [...source.matchAll(/(?:src|href|from|url)\s*[=(]?\s*["']([^"']+)["']/g)].map((m) => m[1]);
    refs.filter((ref) => !/^(https?:|data:|#)/.test(ref)).forEach((ref) => {
      const fromDir = file.split("/").slice(0, -1).length;
      const ups = (ref.match(/\.\.\//g) || []).length;
      assert.ok(ups < fromDir, file + " 引用了資料夾外的 " + ref);
    });
  }
});
