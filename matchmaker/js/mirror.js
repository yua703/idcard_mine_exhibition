/**
 * 全螢幕：媒婆雙手拿著一面金色雕花鏡子，鏡子裡是觀眾心中的人影。
 * 人影的手上綁著紅線，紅線穿出鏡框、連到畫面外（接到電視外的真紅線、觀眾手上）。
 *
 * 呼吸：頭、左手、右手各自起伏，時間錯開，像真的人；鏡子跟著手動。
 */
import { Pen } from "./pixel.js";
import { boothImg, boothReady } from "./art.js";
import { drawSoul, soulAnchor } from "./soul.js";

export const BG = "#120c10";
// 鏡框外緣、鏡面、人影的位置（256×144 的像素座標）
export const FRAME = { x: 73, y: 36, w: 110, h: 80, t: 8 };
export const GLASS = { x: FRAME.x + FRAME.t, y: FRAME.y + FRAME.t, w: FRAME.w - FRAME.t * 2, h: FRAME.h - FRAME.t * 2 };
export const SOUL_M = { x: 128, by: GLASS.y + GLASS.h, s: 0.72 };

const wave = (t, period, lag = 0) => (1 - Math.cos(((t - lag) * Math.PI * 2) / period)) / 2;

/** 呼吸的位移（整數像素）。 */
export function breath(t) {
  return {
    head: Math.round(wave(t, 3.4) * 2),
    left: Math.round(wave(t, 3.4, 0.8) * 1.6),
    right: Math.round(wave(t, 3.7, 1.2) * 1.6),
    mirror: Math.round(wave(t, 3.5, 1.0) * 1.4)
  };
}

/** 人影現在在畫面上的位置（給信物飛過去用）。 */
export function soulSpot(t) {
  const b = breath(t);
  return { x: SOUL_M.x, by: SOUL_M.by + b.mirror, s: SOUL_M.s };
}
export const anchorAt = (token, t) => {
  const s = soulSpot(t);
  return soulAnchor(token, s.x, s.by, s.s);
};

// ───────── 鏡框 ─────────
const GOLD = { out: "#2a1606", dk: "#6a420e", md: "#b07a1c", base: "#d8a32e", lt: "#f2c84a", hi: "#fff0a0" };

function curl(p, x, y, dir, c1, c2) {
  // 小小的捲草紋
  p.px(x, y, c1);
  p.px(x + dir, y - 1, c1);
  p.px(x + dir * 2, y - 1, c2);
  p.px(x + dir * 2, y, c1);
  p.px(x + dir, y + 1, c2);
}

function ornament(p, cx, cy, big = false) {
  // 角落／中間的雕花：一顆圓形寶飾 + 四周的捲草
  const r = big ? 4 : 3;
  p.disc(cx, cy, r + 1, GOLD.out);
  p.disc(cx, cy, r, GOLD.md);
  p.disc(cx - 1, cy - 1, r - 1, GOLD.base);
  p.disc(cx - 1, cy - 1, Math.max(1, r - 2), GOLD.lt);
  p.px(cx - 2, cy - 2, GOLD.hi);
  curl(p, cx + r + 1, cy, 1, GOLD.base, GOLD.dk);
  curl(p, cx - r - 1, cy, -1, GOLD.base, GOLD.dk);
  p.rect(cx - 1, cy - r - 2, 3, 1, GOLD.base);
  p.rect(cx - 1, cy + r + 1, 3, 1, GOLD.dk);
}

export function drawFrame(p, ox, oy, t) {
  const { x, y, w, h, t: th } = FRAME;
  const X = x + ox, Y = y + oy;
  // 外框陰影與底色
  p.rect(X - 1, Y - 1, w + 2, h + 2, GOLD.out);
  p.rect(X, Y, w, h, GOLD.base);
  // 雕花的外緣：一顆一顆凸出去的葉子
  const hash = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;
  for (let i = 2; i < w - 2; i += 3) {
    const k = 1 + Math.round(hash(i) * 1.4);
    p.rect(X + i, Y - 1 - k, 2, k, hash(i + 3) > 0.5 ? GOLD.lt : GOLD.base);
    p.px(X + i, Y - 2 - k, GOLD.out);
    p.rect(X + i, Y + h + 1, 2, k, hash(i + 7) > 0.5 ? GOLD.md : GOLD.dk);
  }
  for (let j = 2; j < h - 2; j += 3) {
    const k = 1 + Math.round(hash(j + 50) * 1.4);
    p.rect(X - 1 - k, Y + j, k, 2, hash(j + 9) > 0.5 ? GOLD.lt : GOLD.base);
    p.rect(X + w + 1, Y + j, k, 2, hash(j + 11) > 0.5 ? GOLD.md : GOLD.dk);
  }
  // 雕花凹下去的暗紅小洞
  for (let n = 0; n < 70; n += 1) {
    const side = n % 4, u = hash(n + 100);
    const d = 1 + Math.floor(hash(n + 200) * (th - 3));
    const [px, py] = side === 0 ? [X + 2 + u * (w - 4), Y + d] : side === 1 ? [X + 2 + u * (w - 4), Y + h - 1 - d] : side === 2 ? [X + d, Y + 2 + u * (h - 4)] : [X + w - 1 - d, Y + 2 + u * (h - 4)];
    p.px(px, py, hash(n + 300) > 0.5 ? "#8a3a12" : "#5a1e0c");
  }
  // 外緣立體：上左亮、下右暗
  p.rect(X, Y, w, 1, GOLD.hi);
  p.rect(X, Y, 1, h, GOLD.lt);
  p.rect(X, Y + h - 1, w, 1, GOLD.dk);
  p.rect(X + w - 1, Y, 1, h, GOLD.dk);
  // 中間一圈凹槽 + 珠子
  const m = 3;
  p.frame(X + m, Y + m, w - m * 2, h - m * 2, GOLD.md);
  p.frame(X + m + 1, Y + m + 1, w - m * 2 - 2, h - m * 2 - 2, GOLD.lt);
  for (let i = X + m + 3; i < X + w - m - 3; i += 3) {
    p.px(i, Y + m, GOLD.hi);
    p.px(i, Y + h - m - 1, GOLD.lt);
  }
  for (let j = Y + m + 3; j < Y + h - m - 3; j += 3) {
    p.px(X + m, j, GOLD.hi);
    p.px(X + w - m - 1, j, GOLD.lt);
  }
  // 內緣：深色一圈再一條亮線
  p.frame(X + th - 2, Y + th - 2, w - (th - 2) * 2, h - (th - 2) * 2, GOLD.dk);
  p.frame(X + th - 1, Y + th - 1, w - (th - 1) * 2, h - (th - 1) * 2, GOLD.out);
  // 四個角、上下中間、左右中間的雕花
  for (const [cx, cy] of [[X + 3, Y + 3], [X + w - 4, Y + 3], [X + 3, Y + h - 4], [X + w - 4, Y + h - 4]]) ornament(p, cx, cy, true);
  // 上方的貝殼頂飾（凸出框外）
  const tx = X + w / 2;
  for (let i = 0; i < 6; i += 1) p.rect(tx - 7 + i, Y - 1 - i, 15 - i * 2, 1, i === 5 ? GOLD.hi : i % 2 ? GOLD.lt : GOLD.base);
  p.rect(tx - 8, Y - 1, 17, 1, GOLD.out);
  ornament(p, tx, Y + 2);
  // 下方的垂飾
  for (let i = 0; i < 4; i += 1) p.rect(tx - 5 + i, Y + h + i, 11 - i * 2, 1, i % 2 ? GOLD.dk : GOLD.md);
  ornament(p, tx, Y + h - 3);
  ornament(p, X + 3, Y + h / 2);
  ornament(p, X + w - 4, Y + h / 2);
}

// ───────── 鏡面 ─────────
export function drawGlass(p, ox, oy, t) {
  const { x, y, w, h } = GLASS;
  const X = x + ox, Y = y + oy;
  for (let j = 0; j < h; j += 1) p.rect(X, Y + j, w, 1, j < h * 0.35 ? "#a9a4bc" : j < h * 0.7 ? "#9893b0" : "#8a84a4");
  // 斜的反光帶，慢慢移動
  const g = p.g;
  g.save();
  g.beginPath();
  g.rect(X, Y, w, h);
  g.clip();
  const shift = Math.sin(t * 0.4) * 6;
  for (const [off, wd, c] of [[10, 14, "#c3bfd2"], [34, 5, "#c9c6da"], [70, 20, "#b4afc8"]]) {
    for (let j = 0; j < h; j += 1) p.rect(X + off + shift + (h - j) * 0.7, Y + j, wd, 1, c);
  }
  // 細的刮痕
  p.line(X + 4, Y + h - 4, X + 40, Y + 4, "#7c7694");
  p.line(X + 62, Y + h - 2, X + w - 4, Y + 18, "#7c7694");
  // 上面被框擋住的陰影
  p.rect(X, Y, w, 1, "#5a5470");
  p.rect(X, Y, 1, h, "#6a6480");
  g.restore();
}

/** 鏡面裂痕（progress 0→1 慢慢裂開）。 */
function drawGlassCracks(p, oy, progress) {
  const v = Math.max(0, Math.min(1, progress));
  if (v <= 0) return;
  const c = { x: GLASS.x + GLASS.w * 0.62, y: GLASS.y + oy + GLASS.h * 0.3 };
  const arms = [[-40, 28], [-30, -12], [32, -14], [30, 30], [-6, 34], [10, -16]];
  for (const [ax, ay] of arms) {
    let px = c.x, py = c.y;
    for (let i = 1; i <= 4; i += 1) {
      const u = i / 4;
      if (u > v + 0.01) break;
      const nx = c.x + ax * u + (i % 2 ? 2 : -2), ny = c.y + ay * u + (i % 2 ? -1 : 1);
      p.line(px, py + 1, nx, ny + 1, "#5a5470");
      p.line(px, py, nx, ny, "#ffffff");
      px = nx;
      py = ny;
    }
  }
  p.disc(c.x, c.y, 1, "#ffffff");
}

// ───────── 手（扶著鏡框）─────────
const SKIN = "#f0cdbd", SKIN_D = "#d9a493", SKIN_L = "#fbe6d8", NAIL = "#7a2a8a", NAIL_L = "#b04ac0", RING = "#e8b83a";
function hand(p, x, y, dir) {
  // dir=1：左手（手指往右扣住鏡框左邊）；dir=-1：右手
  // 手掌在框外
  p.oval(x - dir * 3, y + 9, 3, 9, SKIN_D);
  p.oval(x - dir * 3, y + 8, 2, 8, SKIN);
  // 四根手指扣在框上
  for (let i = 0; i < 4; i += 1) {
    const fy = y + i * 4 + (i === 3 ? 1 : 0);
    const len = i === 0 || i === 3 ? 6 : 7;
    const fx = dir > 0 ? x - 1 : x - len + 2;
    p.rect(fx, fy, len, 3, SKIN_D);
    p.rect(fx, fy, len, 2, SKIN);
    p.rect(dir > 0 ? fx + 1 : fx + 2, fy, len - 3, 1, SKIN_L);
    // 指甲
    const nx = dir > 0 ? fx + len - 2 : fx;
    p.rect(nx, fy, 2, 2, NAIL);
    p.px(dir > 0 ? nx + 1 : nx, fy, NAIL_L);
  }
  // 戒指與手環
  p.rect(dir > 0 ? x + 1 : x - 3, y + 4, 2, 2, RING);
  p.rect(x - dir * 4 - 3, y + 18, 7, 2, RING);
  p.rect(x - dir * 4 - 3, y + 20, 7, 1, "#9a6a14");
  p.px(x - dir * 4, y + 18, "#ff3b54");
}

// ───────── 紅線 ─────────
function thick(p, pts, c, sh) {
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    p.line(a[0], a[1] + 3, b[0], b[1] + 3, sh);
  }
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    p.line(a[0], a[1], b[0], b[1], c);
    p.line(a[0], a[1] + 1, b[0], b[1] + 1, c);
    p.line(a[0], a[1] + 2, b[0], b[1] + 2, c);
  }
  for (let i = 1; i < pts.length; i += 2) p.px(pts[i][0], pts[i][1], "#ff7a84");
}
function curve(p0, p1, p2, p3, t, n = 28, amp = 1.2) {
  const out = [];
  for (let i = 0; i <= n; i += 1) {
    const u = i / n, v = 1 - u;
    const x = v ** 3 * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0];
    const y = v ** 3 * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1] + Math.sin(t * 1.6 + u * 7) * Math.sin(u * Math.PI) * amp;
    out.push([x, y]);
  }
  return out;
}

/** 整個全螢幕畫面。opts：marks、hitAt、glow（解讀時鏡子發亮 0～1）。 */
export function drawMirrorScene(p, t, { marks = [], hitAt = -99, glow = 0 } = {}) {
  const g = p.g;
  const b = breath(t);
  p.rect(0, 0, 256, 144, BG);
  // 背後一點點暗紅的光
  g.globalAlpha = 0.25;
  p.disc(128, 74, 70, "#2a1020");
  p.disc(128, 74, 52, "#341428");
  g.globalAlpha = 1;

  // 左上的紅線（從畫面外繞到鏡子後面）
  thick(p, curve([36, -4], [-6, 40], [8, 92], [FRAME.x + 2, 86 + b.mirror], t, 30, 1.5), "#ff1e2e", "#5a0a14");

  // 媒婆的頭和頭髮（從手繪圖上半部裁下來）
  if (boothReady()) {
    const im = boothImg("noball");
    g.drawImage(im, 0, 0, 97, 44, 128 - 48, -3 + b.head, 97, 44);
  }

  // 鏡子
  const oy = b.mirror;
  drawFrame(p, 0, oy, t);
  drawGlass(p, 0, oy, t);
  g.save();
  g.beginPath();
  g.rect(GLASS.x, GLASS.y + oy, GLASS.w, GLASS.h);
  g.clip();
  const sp = soulSpot(t);
  // 碎鏡：鏡子先裂開（下一秒鏡中的人影才跟著裂）
  if (marks.includes("mirror")) drawGlassCracks(p, oy, marks.at(-1) === "mirror" ? (t - hitAt) / 0.35 : 1);
  drawSoul(g, sp.x, sp.by, t, marks, { s: sp.s, hitAt });
  if (glow > 0) {
    g.globalAlpha = glow * 0.5;
    p.rect(GLASS.x, GLASS.y + oy, GLASS.w, GLASS.h, "#fff6e0");
    g.globalAlpha = 1;
  }
  g.restore();

  // 鏡中人的右手伸出來，放在鏡框下緣；手腕綁著紅線，紅線往右下延伸到畫面外（連到觀眾）
  const hx = 146, hy = FRAME.y + FRAME.h - 4 + oy;
  p.oval(hx, hy, 12, 5, "#8a2ab0");
  p.oval(hx, hy, 11, 4, "#0a0610");
  p.rect(hx - 10, hy - 6, 9, 3, "#0a0610");
  p.px(hx - 11, hy - 5, "#8a2ab0");
  // 綁在手腕上的紅線：繞兩圈，打一個結
  p.rect(hx - 5, hy - 5, 2, 10, "#ff1e2e");
  p.rect(hx - 2, hy - 5, 2, 10, "#ff1e2e");
  p.px(hx - 3, hy - 6, "#ff7a84");
  p.rect(hx - 4, hy - 8, 2, 3, "#ff1e2e");
  p.rect(hx - 2, hy - 9, 2, 2, "#ff1e2e");
  thick(p, curve([hx - 2, hy + 4], [hx + 10, hy + 14], [214, 108], [262, 112], t, 28, 1.4), "#ff1e2e", "#5a0a14");

  // 雙手扶著鏡框兩邊
  hand(p, FRAME.x - 1, 58 + oy + b.left - b.mirror, 1);
  hand(p, FRAME.x + FRAME.w, 60 + oy + b.right - b.mirror, -1);
}
