/**
 * 配對規則（純邏輯，電視端與測試共用）。
 *
 * 每個人有兩樣資料：
 *   信物 marks：三段經歷變成的三個信物 → 數出六種特質各有幾個
 *   願望 wish：一種特質，代表「我想找怎樣的人」
 * 擲筊兩片：你那片＝他心裡有沒有你的願望；他那片＝你心裡有沒有他的願望。
 * （函式參數還叫 face，指的就是觀眾的信物陣列。）
 */
import { TAGS, TOKENS, DESIGNERS } from "./data.js";

export function counts(face) {
  const c = Object.fromEntries(TAGS.map((t) => [t, 0]));
  for (const id of face) if (TOKENS[id]) c[TOKENS[id].tag] += 1;
  return c;
}

/** 依片數由多到少排序的特質（平手時隨機，讓同樣的臉也會抽到不同牌）。 */
export function ranked(face, rng = Math.random) {
  const c = counts(face);
  const jitter = Object.fromEntries(TAGS.map((t) => [t, rng()]));
  return [...TAGS].sort((a, b) => c[b] - c[a] || jitter[a] - jitter[b]);
}

export function topTags(face) {
  const c = counts(face);
  return [...TAGS].sort((a, b) => c[b] - c[a] || TAGS.indexOf(a) - TAGS.indexOf(b));
}

/** 三張牌：兩張補你缺的、一張跟你一樣的，順序打亂。 */
export function dealCards(face, rng = Math.random) {
  const r = ranked(face, rng);
  const cards = [
    { tag: r.at(-1), kind: "lack" },
    { tag: r.at(-2), kind: "lack" },
    { tag: r.at(0), kind: "same" }
  ];
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function pieces(face, tag) {
  return face.filter((id) => TOKENS[id]?.tag === tag);
}

/** 你和某位設計師的各項分數。 */
export function pair(face, wish, d) {
  const need = pieces(d.marks, wish).length; // 他有你要的
  const want = pieces(face, d.wish).length; // 你有他要的
  const same = [...new Set(face.filter((id) => d.marks.includes(id)))];
  return { need, want, same, score: need + want + same.length * 0.5, mine: need > 0, theirs: want > 0 };
}

/**
 * 挑三位候選人：最符合你願望的、跟你最像的、最想要你的。
 * 保證：三位裡至少一位會兩片都點頭；都沒有的話，分數最高的那位標成 forced（他會願意給你機會）。
 */
export function pickCandidates(face, wish, designers = DESIGNERS) {
  const pool = designers.filter((d) => d.open !== false).map((d) => ({ d, ...pair(face, wish, d) }));
  const used = new Set();
  const take = (key, kind) => {
    const best = pool
      .filter((p) => !used.has(p.d.id))
      .sort((a, b) => key(b) - key(a) || b.score - a.score || a.d.id.localeCompare(b.d.id))[0];
    if (!best) return null;
    used.add(best.d.id);
    return { ...best, kind };
  };
  let list = [
    take((p) => p.need + (p.mine ? 10 : 0), "need"),
    take((p) => p.same.length, "alike"),
    take((p) => p.want + (p.theirs ? 10 : 0), "wants")
  ].filter(Boolean);

  // 有一位兩邊都點頭的就好；沒有的話，換進池子裡兩邊都點頭的人。
  if (!list.some((c) => c.mine && c.theirs)) {
    const mutual = pool
      .filter((p) => p.mine && p.theirs && !used.has(p.d.id))
      .sort((a, b) => b.score - a.score)[0];
    if (mutual && list.length) {
      const worst = [...list].sort((a, b) => a.score - b.score)[0];
      list = list.map((c) => (c === worst ? { ...mutual, kind: worst.kind === "need" ? "need" : "other" } : c));
    } else if (list.length) {
      const best = [...list].sort((a, b) => b.score - a.score)[0];
      best.forced = true;
    }
  }
  return list;
}

/** 擲筊結果。rejections：已經被拒絕幾次（兩次之後一定成功）。 */
export function throwBlocks(cand, rejections) {
  if (cand.forced || rejections >= 2) {
    return { mine: true, theirs: true, holy: true, forced: !(cand.mine && cand.theirs) };
  }
  return { mine: cand.mine, theirs: cand.theirs, holy: cand.mine && cand.theirs, forced: false };
}

const names = (ids) => [...new Set(ids)].map((id) => TOKENS[id].unit + TOKENS[id].name);
const joinNames = (list) => (list.length > 1 ? list.slice(0, -1).join("、") + "和" + list.at(-1) : list[0] ?? "");

/** 擲筊沒成功時，媒婆說的原因。 */
export function rejectLine(cand, wish, result) {
  const d = cand.d;
  if (result.mine && !result.theirs) return `你看上他，但他在找${d.wish}的人，你心裡還沒有。`;
  if (!result.mine && result.theirs) return `他其實很想要你……但他心裡沒有你要的${wish}。`;
  return "神明笑了。你們都不是彼此要的人。";
}

/** 揭曉時的理由（兩邊都說）。 */
export function reasons(face, wish, cand, result) {
  const d = cand.d;
  const lines = [];
  const his = names(pieces(d.marks, wish));
  const yours = names(pieces(face, d.wish));
  if (his.length) lines.push(`你想找${wish}的人，${d.name}心裡有${joinNames(his)}。`);
  else lines.push(`你想找${wish}的人，${d.name}心裡還沒有，但他想陪你一起找。`);
  if (yours.length) lines.push(`${d.name}想找${d.wish}的人，你心裡有${joinNames(yours)}。`);
  else lines.push(`${d.name}想找${d.wish}的人，你還沒有，但他願意給你一次機會。`);
  if (cand.same.length) lines.push(`你們心裡都有${joinNames(names(cand.same))}，走過相似的路。`);
  lines.push(result.forced ? "緣分這種事，有時候是自己爭取來的。" : "你們都選了對方。");
  return lines;
}
