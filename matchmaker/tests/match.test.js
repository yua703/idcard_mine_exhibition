import test from "node:test";
import assert from "node:assert/strict";
import { NODES, TOKENS, DESIGNERS, TAGS, CARD } from "../js/data.js";
import { counts, dealCards, pickCandidates, throwBlocks, reasons, rejectLine } from "../js/match.js";

// 所有可能的選法：每個節點 3 選 1 → 3^3 = 27 種。
function allFaces() {
  const byPart = NODES.map((n) => n.opts.map((o) => o.token));
  let faces = [[]];
  for (const options of byPart) faces = faces.flatMap((f) => options.map((o) => [...f, o]));
  return faces;
}

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test("every node has three scenes with different tags", () => {
  for (const n of NODES) {
    assert.equal(n.opts.length, 3, n.name);
    assert.equal(new Set(n.opts.map((o) => TOKENS[o.token].tag)).size, 3, n.name);
    for (const o of n.opts) assert.ok(o.line.length > 5, o.id);
  }
  for (const k of Object.values(TOKENS)) assert.ok(TAGS.includes(k.tag), k.name);
});

test("designers have three valid tokens and a valid wish", () => {
  assert.equal(DESIGNERS.length, 3);
  for (const d of DESIGNERS) {
    assert.equal(d.marks.length, 3, d.id);
    for (const m of d.marks) assert.ok(TOKENS[m], d.id + " " + m);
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
  const face = ["seed", "knife", "match"];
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
