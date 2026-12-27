import test from "node:test";
import assert from "node:assert/strict";
import { FRAGMENTS, PARTS, DESIGNERS, TAGS, CARD } from "../js/data.js";
import { counts, dealCards, pickCandidates, throwBlocks, reasons, rejectLine } from "../js/match.js";

// 所有可能的臉：每個部位 3 選 1 → 3^5 = 243 種。
function allFaces() {
  const byPart = PARTS.map((p) => FRAGMENTS.filter((f) => f.part === p.id).map((f) => f.id));
  let faces = [[]];
  for (const options of byPart) faces = faces.flatMap((f) => options.map((o) => [...f, o]));
  return faces;
}

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test("every part has three fragments with different tags", () => {
  for (const p of PARTS) {
    const list = FRAGMENTS.filter((f) => f.part === p.id);
    assert.equal(list.length, 3, p.id);
    assert.equal(new Set(list.map((f) => f.tag)).size, 3, p.id);
  }
  for (const f of FRAGMENTS) assert.ok(TAGS.includes(f.tag), f.id);
});

test("designers have one fragment per part and a valid wish", () => {
  for (const d of DESIGNERS) {
    assert.deepEqual(d.face.map((id) => FRAGMENTS.find((f) => f.id === id).part), PARTS.map((p) => p.id), d.id);
    assert.ok(TAGS.includes(d.wish), d.id);
  }
});

test("cards: two from what you lack, one from what you have most", () => {
  for (const face of allFaces()) {
    const c = counts(face);
    const cards = dealCards(face, seeded(7));
    assert.equal(cards.length, 3);
    assert.equal(new Set(cards.map((k) => k.tag)).size, 3);
    const max = Math.max(...Object.values(c));
    assert.equal(c[cards.find((k) => k.kind === "same").tag], max);
    for (const k of cards) assert.ok(CARD[k.tag]);
  }
});

test("three candidates, at least one of them says yes", () => {
  for (const face of allFaces()) {
    for (const wish of TAGS) {
      const list = pickCandidates(face, wish);
      assert.equal(list.length, 3);
      assert.equal(new Set(list.map((c) => c.d.id)).size, 3);
      assert.ok(list.some((c) => (c.mine && c.theirs) || c.forced), face.join(","));
    }
  }
});

test("after two rejections the next throw always succeeds", () => {
  const face = allFaces()[0];
  const [c] = pickCandidates(face, "穩健");
  assert.equal(throwBlocks({ ...c, mine: false, theirs: false, forced: false }, 2).holy, true);
  assert.equal(throwBlocks({ ...c, mine: false, theirs: true, forced: false }, 0).holy, false);
});

test("reasons and reject lines are filled in", () => {
  const face = ["flag", "bolt", "flame", "engine", "shark"];
  const list = pickCandidates(face, "分析");
  for (const c of list) {
    const r = throwBlocks(c, 0);
    const text = r.holy ? reasons(face, "分析", c, r).join("") : rejectLine(c, "分析", r);
    assert.ok(text.length > 10);
    assert.equal(/undefined|null/.test(text), false, text);
  }
});

test("every designer can be the final match", () => {
  const wins = Object.fromEntries(DESIGNERS.map((d) => [d.id, 0]));
  allFaces().forEach((face, i) => {
    for (const card of dealCards(face, seeded(i + 1))) {
      for (const c of pickCandidates(face, card.tag)) if ((c.mine && c.theirs) || c.forced) wins[c.d.id] += 1;
    }
  });
  for (const d of DESIGNERS) assert.ok(wins[d.id] > 0, d.id + " never matches");
});
