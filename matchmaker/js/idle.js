/**
 * 等待畫面（掃 QR code 之前）：一大群灰色的人，中間三個黑影是我們三位組員。
 *
 *   - 每配對成功一次，人群裡就有一個灰色的人，頭上連一條紅線到那位組員身上。
 *     （紀錄存在這台電視的瀏覽器裡，展覽期間會越連越多。Shift + R 清掉重來。）
 *   - 三位組員輪流亮起來：輪到的人變紅色、他的紅線一條一條出現；另外兩位暗下去、紅線收起來。
 *   - 偶爾人群裡兩個路人之間也會連起一條紅線，豐富畫面。
 *
 * 素材（分三層，黑影才能往下沉、還是被前面的人擋住）：
 *   images/idle/back.png（黑影那一排和後面的人）、fig0～2.png（三位組員）、front.png（前面的人）
 *   ids.png（每一格是哪個灰色的人，用來讓連到紅線的人變亮）、idle.json（人頭和組員的位置）
 * 這些是用 art-source/人群/crowd_idle.py 產生的。
 */
import { Pen } from "./pixel.js";

const KEY = "g18.matches";
const TURN = 7; // 每位組員亮幾秒
const IDS = ["A", "B", "C"]; // 對應 data.js DESIGNERS 的 id，左到右
const RED = "#e0261c", RED_D = "#6a0c10", RED_L = "#ff6a5a";
const SINK = 4; // 沒輪到的組員往下沉幾格

let ready = false, back = null, front = null, info = null;
const team = []; // { black, red, gray }：每位組員上好色的圖
let idData = null; // 每一格是哪個人（編號＋1）
const glowCache = new Map(); // 每個灰色的人變亮用的圖
const load = (src) => new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.src = src;
});
function tint(im, color) {
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
if (typeof Image !== "undefined") {
  (async () => {
    let idsIm;
    [back, front, idsIm, info] = await Promise.all([load("images/idle/back.png"), load("images/idle/front.png"), load("images/idle/ids.png"), fetch("images/idle/idle.json").then((r) => r.json())]);
    const c = document.createElement("canvas");
    c.width = idsIm.width;
    c.height = idsIm.height;
    const cg = c.getContext("2d");
    cg.drawImage(idsIm, 0, 0);
    idData = cg.getImageData(0, 0, c.width, c.height).data;
    const ims = await Promise.all([0, 1, 2].map((k) => load(`images/idle/fig${k}.png`)));
    for (const im of ims) {
      // 紅色的身體加一點點質感：先塗紅，再疊一層暗紅的雜點
      const red = tint(im, RED);
      const g = red.getContext("2d");
      g.globalCompositeOperation = "source-atop";
      for (let i = 0; i < 260; i += 1) {
        g.fillStyle = Math.random() < 0.5 ? "#b81a14" : "#ff3a2a";
        g.fillRect(Math.floor(Math.random() * im.width), Math.floor(Math.random() * im.height), 1, 1);
      }
      team.push({ black: im, red, gray: tint(im, "#46464a") });
    }
    ready = true;
  })();
}

/** 某一個灰色的人變亮用的圖（只有他看得到的那些格子）。 */
function glowOf(pid) {
  if (glowCache.has(pid)) return glowCache.get(pid);
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  const g = c.getContext("2d");
  const img = g.createImageData(256, 144);
  for (let i = 0; i < 256 * 144; i += 1) {
    const v = idData[i * 4] + idData[i * 4 + 1] * 256;
    if (v === pid + 1) img.data.set([255, 246, 236, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  glowCache.set(pid, c);
  return c;
}

// ───────── 配對紀錄 ─────────
function loadMatches() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { A: m.A ?? [], B: m.B ?? [], C: m.C ?? [] };
  } catch {
    return { A: [], B: [], C: [] };
  }
}
let matches = loadMatches();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(matches));
  } catch {}
}

// 一開場就固定連好的紅線（每位組員 1～3 條），之後體驗者配對到的再一條一條加上去
const BASE_COUNT = { A: 2, B: 1, C: 3 };
let base = null;
function baseLinks() {
  if (base || !info) return base ?? { A: [], B: [], C: [] };
  // 固定的亂數：每次打開都是同一批人，不會每次換
  let seed = 18;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const n = info.heads.length;
  const pool = [...Array(n).keys()].filter((i) => !nearQR(i));
  base = { A: [], B: [], C: [] };
  for (const id of IDS) {
    for (let k = 0; k < BASE_COUNT[id]; k += 1) {
      // 盡量挑離彼此遠一點的人，線才不會擠成一團
      let best = -1, bestD = -1;
      for (let tries = 0; tries < 40; tries += 1) {
        const c = pool[Math.floor(rnd() * pool.length)];
        if (Object.values(base).flat().includes(c)) continue;
        const me = info.team[IDS.indexOf(id)];
        if (Math.abs(info.heads[c].x - me.x) < 24) continue; // 不要挑就站在組員旁邊的人，線太短看不出來
        const d = Math.min(999, ...Object.values(base).flat().map((o) => Math.abs(info.heads[o].x - info.heads[c].x)));
        if (d > bestD) (bestD = d), (best = c);
      }
      if (best >= 0) base[id].push(best);
    }
  }
  return base;
}
const linksOf = (id) => [...baseLinks()[id], ...(matches[id] ?? [])];

/** 有人跟組員配對成功：在人群裡挑一個還沒被連過的灰色的人，連一條紅線到這位組員。 */
export function recordMatch(designerId) {
  if (!IDS.includes(designerId)) return;
  const n = info?.heads.length ?? 60;
  const used = new Set(IDS.flatMap(linksOf));
  const free = [...Array(n).keys()].filter((i) => !used.has(i) && !nearQR(i));
  const pool = free.length ? free : [...Array(n).keys()];
  matches[designerId].push(pool[Math.floor(Math.random() * pool.length)]);
  save();
}
export function clearMatches() {
  matches = { A: [], B: [], C: [] };
  save();
}
export const matchCount = (id) => linksOf(id).length;

// QR code 擋住的地方（中間偏下），那裡的人頭不拿來連線
const QR_BOX = { x: 96, y: 80, w: 64, h: 64 };
function nearQR(i) {
  const h = info?.heads[i];
  return h && h.x > QR_BOX.x - 4 && h.x < QR_BOX.x + QR_BOX.w + 4 && h.y > QR_BOX.y - 6;
}

// ───────── 紅線 ─────────
/** 從 a 拉到 b 的紅線（往上拱起來），只畫出前面 frac 的長度。 */
function string(p, ax, ay, bx, by, t, frac = 1, alpha = 1) {
  if (frac <= 0) return;
  const g = p.g;
  // 圓圓的拱形：兩個控制點都拉到上面，比拋物線更像一道彎彎的弧
  const lift = 12 + Math.abs(bx - ax) * 0.3;
  const top = Math.max(3, Math.min(ay, by) - lift); // 不要拱出畫面上緣
  const c1x = ax + (bx - ax) * 0.08, c2x = bx - (bx - ax) * 0.08;
  const n = Math.max(12, Math.round((Math.abs(bx - ax) + (Math.min(ay, by) - top) * 2) / 2.5));
  const pts = [];
  for (let i = 0; i <= n * frac; i += 1) {
    const u = i / n, v = 1 - u;
    const sway = Math.sin(t * 1.4 + u * 5 + ax * 0.1) * Math.sin(u * Math.PI) * 1.2;
    const x = v ** 3 * ax + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u ** 3 * bx;
    const y = v ** 3 * ay + 3 * v * v * u * top + 3 * v * u * u * top + u ** 3 * by + sway;
    pts.push([x, y]);
  }
  g.globalAlpha = alpha;
  for (let i = 1; i < pts.length; i += 1) p.line(pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, RED_D);
  for (let i = 1; i < pts.length; i += 1) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], RED);
  // 一顆光點沿著紅線跑
  if (frac >= 1 && pts.length > 2) {
    const k = Math.floor(((t * 0.5 + ax * 0.01) % 1) * pts.length);
    p.px(pts[k][0], pts[k][1], RED_L);
  }
  g.globalAlpha = 1;
}

// 偶爾兩個路人連在一起
let pair = null, nextPair = 4;
function pickPair(t) {
  const H = info.heads;
  for (let tries = 0; tries < 30; tries += 1) {
    const a = Math.floor(Math.random() * H.length), b = Math.floor(Math.random() * H.length);
    const d = Math.abs(H[a].x - H[b].x);
    if (a !== b && d > 18 && d < 70 && Math.abs(H[a].row - H[b].row) <= 1 && !nearQR(a) && !nearQR(b)) return { a, b, t0: t };
  }
  return null;
}

/** 畫一幀等待畫面。回傳現在亮起來的組員（0～2）和他的紅線數，給 HTML 顯示用。 */
export function drawIdle(g, t) {
  const p = new Pen(g);
  if (!ready) {
    p.rect(0, 0, 256, 144, "#2c2c2e");
    return null;
  }
  g.drawImage(back, 0, 0);
  const turn = Math.floor(t / TURN) % 3;
  const u = t % TURN;
  const on = Math.min(1, u / 0.6) * Math.min(1, (TURN - u) / 0.6); // 淡入、淡出
  // 三位組員：輪到的人站起來、變紅；另外兩位往下沉一點、變灰
  for (let k = 0; k < 3; k += 1) {
    const lit = k === turn ? on : 0;
    const sink = Math.round((1 - lit) * SINK);
    g.drawImage(team[k].black, 0, sink);
    g.globalAlpha = (1 - lit) * 0.75;
    g.drawImage(team[k].gray, 0, sink);
    g.globalAlpha = lit * (0.88 + 0.12 * Math.sin(t * 2.2));
    g.drawImage(team[k].red, 0, sink);
    g.globalAlpha = 1;
  }
  g.drawImage(front, 0, 0);
  // 他的紅線：一條一條長出來，連到的人也跟著亮起來
  const me = info.team[turn];
  const tx = me.x, ty = me.top + Math.round((1 - on) * SINK);
  const list = linksOf(IDS[turn]);
  list.forEach((hi, i) => {
    const h = info.heads[hi];
    if (!h) return;
    const frac = Math.max(0, Math.min(1, (u - 0.5 - i * 0.18) / 0.5));
    if (frac > 0) {
      g.globalAlpha = on * frac * 0.32;
      g.drawImage(glowOf(h.id), 0, 0);
      g.globalAlpha = 1;
    }
    string(p, h.x, h.y, tx, ty, t, frac, on);
    if (frac >= 1) {
      // 灰色的人頭頂上一個小結
      g.globalAlpha = on;
      p.rect(h.x - 1, h.y - 1, 3, 1, RED);
      g.globalAlpha = 1;
    }
  });
  // 路人之間的紅線
  if (!pair && t > nextPair) {
    pair = pickPair(t);
    nextPair = t + 9 + Math.random() * 8;
  }
  if (pair) {
    const e = t - pair.t0;
    const A = info.heads[pair.a], B = info.heads[pair.b];
    const fade = e < 3.2 ? 1 : Math.max(0, 1 - (e - 3.2) / 0.8);
    // 連在一起的兩個路人也亮一點
    g.globalAlpha = fade * Math.min(1, e / 0.8) * 0.3;
    g.drawImage(glowOf(A.id), 0, 0);
    g.drawImage(glowOf(B.id), 0, 0);
    g.globalAlpha = 1;
    string(p, A.x, A.y, B.x, B.y, t, Math.min(1, e / 0.8), fade * 0.9);
    if (e > 4) pair = null;
  }
  return { turn, count: list.length, x: tx, y: ty, on };
}
