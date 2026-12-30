/**
 * 心中的人影（鏡子裡的那個人）。
 *
 * 身體的形狀固定，頭一開始是黑底上大片彩色像火焰一樣流動、一直變形；
 * 每選一段經歷，流動就收斂一點，人影一層一層長成「你」：
 *
 *   第一段（小時候）→ 內在：決定整體的顏色
 *     seed 種子（雨夜公車站）    冷色系
 *     feather 羽毛（黃昏堤防）    暖色系
 *     umbrella 傘（樹下撐傘）     冷暖都有，還多了綠色
 *   第二段（關係）→ 外在：決定形狀
 *     knife 刀（紅線斷掉）       一把刀出現在鏡中刺進身體左邊；頭縮小、長出幾根大尖刺、
 *                                 動作變慢；顏色改成由內往外一圈圈擴散；傷口流血
 *     chain 鎖鏈（月台）          好幾條粗鎖鏈從鏡子邊緣過來纏住身體，一條勒緊頭，頭被擠壓變形；
 *                                 顏色只從被勒住的地方往外擴散
 *     mirror 碎鏡（裂開的鏡子）   先是鏡子裂開，下一秒人影跟著裂開；顏色只在裂縫裡
 *   第三段（現在）→ 人格：
 *     match 火柴（深夜書桌）      頭上有顏色的地方誇張地變成火焰往外冒（頭的形狀不變）
 *     key 鑰匙（三扇門）          身體中央出現彩色鑰匙孔，下一秒變黑，彩色像液體一樣往外潑散
 *     flower 花（日出的山頂）     身後升起一圈像日出的光，花瓣往四周飄，顏色變亮
 *
 *   drawSoul(g, cx, by, t, marks, { s, hitAt })
 *     g：canvas 2D context　cx：中心 x　by：身體最下緣 y
 *     marks：選過的信物（依節點順序）　s：大小倍率
 *     hitAt：最後一個信物出現的時間（秒），用來播出場動畫
 */
import { Pen } from "./pixel.js";

const PAL = {
  base: ["#ff2a2a", "#ff8a1e", "#2a2ad8", "#3ad8f0"],
  seed: ["#2a3ad8", "#3ad8f0", "#6a5aff", "#1a8ac8", "#a8f0ff"],
  feather: ["#ff2a2a", "#ff8a1e", "#ffd84a", "#ff5a9a", "#ffe0b0"],
  umbrella: ["#2a3ad8", "#3ad8f0", "#ff8a1e", "#ff2a2a", "#3ad85a", "#a8ff6a"]
};
const INNER = ["seed", "feather", "umbrella"], OUTER = ["knife", "chain", "mirror"], PERSONA = ["match", "key", "flower"];
const BODY = "#0a0610", RIM = "#8a2ab0";
const WHITE = [255, 246, 236], INK = [10, 6, 16], YEL = [255, 216, 74], RED = [255, 59, 30];

// 刀的尖刺：[角度（0＝右，往下為正）, 長度（R 的倍數）, 寬度（弧度）]
const D = Math.PI / 180;
const SPIKES = [
  [-62 * D, 1.45, 0.2], // 右上，最長
  [27 * D, 1.25, 0.22], // 右下，很長
  [-157 * D, 0.85, 0.24], // 左
  [157 * D, 0.8, 0.24], // 左下
  [-114 * D, 0.75, 0.2], // 左上
  [-20 * D, 0.7, 0.2], // 右
  [117 * D, 0.6, 0.22], // 下
  [72 * D, 0.3, 0.18] // 下方的小缺角
];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const palRGB = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v.map(hex)]));
const clamp = (v) => Math.max(0, Math.min(1, v));
const easeOut = (u) => 1 - (1 - u) ** 3;
const frac = (v) => v - Math.floor(v);

const bufs = new Map();
function buffer(n) {
  if (!bufs.has(n)) {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d");
    bufs.set(n, { c, g, img: g.createImageData(n, n) });
  }
  return bufs.get(n);
}

/** 從信物陣列拆出三層。 */
export function layers(marks = []) {
  return {
    inner: marks.find((m) => INNER.includes(m)) ?? null,
    outer: marks.find((m) => OUTER.includes(m)) ?? null,
    persona: marks.find((m) => PERSONA.includes(m)) ?? null
  };
}

export const soulHead = (cx, by, s = 1) => ({ x: cx, y: by - 2.45 * 20 * s, r: 20 * s });
export const soulWrist = (cx, by, s = 1) => ({ x: Math.round(cx + 30 * s), y: Math.round(by - 3) });
export function soulAnchor(id, cx, by, s = 1) {
  const h = soulHead(cx, by, s);
  return { x: h.x, y: h.y };
}

export function drawSoul(g, cx, by, t, marks = [], { s = 1, hitAt = -99 } = {}) {
  const p = new Pen(g);
  const R = 20 * s;
  const L = layers(marks);
  const n = Math.min(3, marks.length);
  const last = marks.at(-1);
  const u = t - hitAt; // 最後一個信物出現了幾秒
  const anim = (id) => last === id && u >= 0 && u < 3;
  cx = Math.round(cx);
  by = Math.round(by);
  const hx = cx, hy = Math.round(by - 2.45 * R);
  const S = Math.max(1, Math.round(s * 2) / 2);

  // ── 參數 ──
  let speed = [1, 0.85, 0.6, 0.5][n];
  if (L.outer === "knife") speed *= 0.45;
  if (L.outer === "chain") speed *= 0.6;
  const frozen = u >= 0 && u < 0.35; // 打中那一下：頭頓住
  const tt = (frozen ? hitAt : t) * speed;
  let amp = [1, 0.7, 0.35, 0.3][n];
  const knifeG = L.outer === "knife" ? (anim("knife") ? clamp((u - 0.6) / 0.4) : 1) : 0;
  const chainG = L.outer === "chain" ? (anim("chain") ? clamp((u - 0.3) / 0.8) : 1) : 0;
  const cracked = L.outer === "mirror" && !(anim("mirror") && u < 0.55);
  const k = 1 - 0.28 * knifeG;
  amp *= 1 - 0.7 * knifeG; // 刀：形狀變硬，幾乎不再晃
  const bandY = -0.12 * R; // 鎖鏈勒住頭的高度
  // 顏色：第一段選完換成那一組；剛選的時候從中間往外換過去
  const oldPal = palRGB.base;
  const newPal = L.inner ? palRGB[L.inner] : palRGB.base;
  const wipe = anim(L.inner) ? easeOut(clamp(u / 1.2)) * R * 2.4 : 1e9;
  const fireG = L.persona === "match" ? (anim("match") ? clamp(u / 0.6) * (1 + 0.4 * Math.max(0, 1 - Math.abs(u - 0.6) * 3)) : 1) : 0;
  const bright = L.persona === "flower" ? (anim("flower") ? clamp(u / 1.2) : 1) : 0;

  const radAt = (ang, dy) => {
    let r = R * k * (1 + amp * (0.13 * Math.sin(3 * ang + tt * 1.7) + 0.09 * Math.sin(5 * ang - tt * 2.3) + 0.06 * Math.sin(7 * ang + tt * 3.1)));
    if (!L.outer || L.outer === "mirror") {
      const up = Math.max(0, -Math.sin(ang));
      r += R * 0.3 * up ** 2 * (0.55 + 0.45 * Math.sin(t * 4.5 + ang * 6)) * (n < 2 ? 1 : 0.5);
    }
    if (knifeG) {
      // 像爆裂的星星：長短不一、方向不對稱的尖刺，兩根特別長（右上、右下）
      for (const [a0, len, w] of SPIKES) {
        let da = Math.abs(ang - a0);
        if (da > Math.PI) da = Math.PI * 2 - da;
        r += R * len * knifeG * Math.max(0, 1 - da / w);
      }
    }
    if (chainG) {
      r *= 1 + 0.07 * chainG;
      r *= 1 - 0.34 * chainG * Math.exp(-(((dy - bandY) / (R * 0.16)) ** 2));
    }
    return r;
  };

  // 頭上某一點的顏色（null＝黑）
  const colorAt = (dx, dy, d, rad) => {
    const pal = d < wipe ? newPal : oldPal;
    const q = 20 / R;
    if (knifeG > 0) {
      // 一次只有一道波，從中心慢慢擴散到邊緣消失，像傷口一陣一陣地痛
      const ph = frac(t / 2.6);
      const front = ph * 1.15; // 波走到哪裡（0＝中心，1＝邊緣）
      const r0 = d / rad;
      const band = 0.16 * (1 - ph * 0.5);
      if (Math.abs(r0 - front) > band || ph > 0.85 || front < 0.3) return null; // 太靠中心時先不顯示（不然像一顆眼珠）
      return pal[(Math.floor(ph * pal.length * 0.999 + (r0 - front > 0 ? 1 : 0)) % pal.length + pal.length) % pal.length];
    }
    if (L.outer === "chain" && chainG > 0) {
      // 只從被勒住的地方往外擴散
      const w = Math.abs(dy - bandY);
      const v = (w / R) * 4 - tt * 1.6;
      const reach = R * (0.12 + 0.45 * chainG);
      if (w > reach) return null;
      if (w > reach * 0.6 && frac(v) > 0.3) return null; // 越外面越稀
      return frac(v) < 0.5 ? pal[(Math.floor(v) % pal.length + pal.length) % pal.length] : null;
    }
    // 大片的顏色像火焰一樣往上流
    const X = dx * q, Y = dy * q + tt * 9;
    const warp = Math.sin(Y * 0.09 + tt * 0.7) * 6 + Math.sin(X * 0.07 - tt * 0.5) * 4;
    const n1 = Math.sin((X + warp) * 0.2) + Math.sin((Y - warp) * 0.16) + 0.7 * Math.sin((X - Y) * 0.12 + tt * 0.9);
    if (n1 > 2.05 - bright * 0.5) return WHITE;
    if (n1 > 0.45 - bright * 0.3) {
      const n2 = Math.sin(X * 0.09 - tt * 0.35) + Math.sin(Y * 0.07 + tt * 0.25) + 0.5 * n1;
      return pal[Math.floor(((n2 + 2.5) / 5) * pal.length * 1.5) % pal.length];
    }
    return null;
  };

  // ── 身後：日出的光（花）──
  if (bright > 0) {
    const grow = anim("flower") ? easeOut(clamp(u / 1.4)) : 1;
    g.save();
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + t * 0.08;
      const len = R * (1.5 + 0.5 * Math.sin(t * 1.3 + i * 2)) * grow;
      g.globalAlpha = 0.4;
      p.line(hx, hy, hx + Math.cos(a) * len, hy + Math.sin(a) * len, i % 2 ? "#ffd27a" : "#ffb0c8");
      p.line(hx + 1, hy, hx + 1 + Math.cos(a) * len, hy + Math.sin(a) * len, i % 2 ? "#ffd27a" : "#ffb0c8");
    }
    g.globalAlpha = 0.25;
    p.disc(hx, hy, R * 1.45 * grow, "#ffe6a0");
    g.restore();
    if (anim("flower") && u < 1) {
      g.globalAlpha = 1 - u;
      p.ring(hx, hy, R * (0.5 + u * 2.2), "#ffffff");
      g.globalAlpha = 1;
    }
  }

  // ── 身體（形狀固定）──
  g.save();
  g.beginPath();
  g.rect(cx - R * 3, by - R * 2, R * 6, R * 2);
  g.clip();
  p.oval(cx, by + R * 0.5, R * 1.9 + 1, R * 1.9 + 1, RIM);
  p.oval(cx, by + R * 0.5 + 1, R * 1.9, R * 1.9, BODY);
  g.restore();
  p.rect(cx - R * 0.35, hy + R * 0.5, R * 0.7, R * 0.9, BODY);

  // ── 頭：每個像素算一次 ──
  const N = Math.ceil(R * 4.4);
  const ox = N / 2, oy = N * 0.6;
  const { c, g: bg, img } = buffer(N);
  const d8 = img.data;
  d8.fill(0);
  const crackX = (dy, i) => (i ? 0.3 : -0.24) * R + (Math.sin(dy * 0.8 + i * 1.7) > 0 ? 1.4 : -1.4) * s;
  const OFF = [[-1.8 * s, -1 * s], [0, 0], [1.8 * s, 1 * s]];
  for (let y = 0; y < N; y += 1) {
    const dyRaw = y - oy + 0.5;
    for (let x = 0; x < N; x += 1) {
      let dx = x - ox + 0.5, dy = dyRaw;
      let col = undefined;
      if (cracked) {
        // 裂成三塊，塊和塊之間的縫裡才有顏色
        const c1 = crackX(dy, 0), c2 = crackX(dy, 1);
        const inGap = Math.abs(dx - c1) < 1.3 * Math.max(1, s) || Math.abs(dx - c2) < 1.3 * Math.max(1, s);
        if (inGap) {
          const d = Math.hypot(dx, dy);
          if (d < radAt(Math.atan2(dy, dx), dy) + 1) {
            const pal = newPal;
            col = pal[(Math.floor(dy * 0.15 - tt * 2) % pal.length + pal.length) % pal.length];
          } else continue;
        } else {
          const piece = dx < c1 ? 0 : dx < c2 ? 1 : 2;
          dx -= OFF[piece][0];
          dy -= OFF[piece][1];
        }
      }
      const d = Math.hypot(dx, dy);
      if (col === undefined) {
        if (d > R * 2.2) continue;
        const ang = Math.atan2(dy, dx);
        const rad = radAt(ang, dy);
        if (d <= rad) {
          col = cracked ? INK : colorAt(dx, dy, d, rad) ?? INK;
        } else if (fireG > 0) {
          // 火焰：邊緣有顏色的地方往外冒火
          let ec = null;
          if (cracked) {
            // 裂開的頭：火從裂縫的兩端冒出來
            const ex = Math.cos(ang) * rad, ey = Math.sin(ang) * rad;
            if (Math.abs(ex - crackX(ey, 0)) < 3.5 * Math.max(1, s) || Math.abs(ex - crackX(ey, 1)) < 3.5 * Math.max(1, s)) ec = newPal[(Math.floor(t * 3 + ang * 2) % newPal.length + newPal.length) % newPal.length];
          } else for (const f of [0.92, 0.8, 0.65]) {
            const er = rad * f;
            ec = colorAt(Math.cos(ang) * er, Math.sin(ang) * er, er, rad);
            if (ec) break;
          }
          if (!ec) continue;
          const F = R * 0.9 * fireG * (0.55 + 0.45 * Math.sin(t * 9 + ang * 7)) * (0.6 + 0.5 * Math.max(0, -Math.sin(ang)));
          const out = d - rad;
          if (out > F || Math.sin(t * 13 + ang * 17 + out * 0.6) < -0.65) continue;
          const qf = out / F;
          col = qf < 0.4 ? ec : qf < 0.75 ? YEL : RED;
        } else continue;
      }
      const i = (y * N + x) * 4;
      d8[i] = col[0];
      d8[i + 1] = col[1];
      d8[i + 2] = col[2];
      d8[i + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);
  const shake = u >= 0 && u < 0.5 ? Math.round(Math.sin(u * 60) * 1.2) : 0;
  g.drawImage(c, Math.round(hx - ox) + shake, Math.round(hy - oy));

  const palNow = PAL[L.inner ?? "base"];
  const flow = (i) => palNow[(Math.floor(t * 2 + i) % palNow.length + palNow.length) % palNow.length];

  // ── 第二層：外形的道具 ──
  if (L.outer === "knife") drawKnife(p, g, cx, by, hy, R, S, t, anim("knife") ? u : 9);
  if (L.outer === "chain") drawChains(p, cx, by, hx, hy, R, S, k, anim("chain") ? u : 9);
  if (cracked) {
    // 身體也裂開，縫裡有顏色
    const pts = [[cx - R * 0.1, by - R * 1.4], [cx + R * 0.2, by - R * 1.1], [cx - R * 0.15, by - R * 0.75], [cx + R * 0.25, by - R * 0.4], [cx, by]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      p.line(pts[i][0] - 1, pts[i][1], pts[i + 1][0] - 1, pts[i + 1][1], "#000000");
      p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], flow(i));
    }
    p.line(cx + R * 0.2, by - R * 1.1, cx + R * 0.9, by - R * 0.9, flow(3));
    p.line(cx - R * 0.15, by - R * 0.75, cx - R * 1.0, by - R * 0.6, flow(1));
  }

  // ── 第三層：人格 ──
  if (L.persona === "key") drawKeyhole(p, g, cx, by, hx, hy, R, S, t, anim("key") ? u : 9, palNow);
  if (L.persona === "flower") {
    // 花瓣往四周飄
    for (let i = 0; i < 16; i += 1) {
      const life = (t * 0.22 + i / 16) % 1;
      const a = i * 2.4 + Math.sin(t * 0.5 + i) * 0.3;
      const dist = R * (1.0 + life * 1.7) * (anim("flower") ? easeOut(clamp(u / 1.2)) : 1);
      const x = hx + Math.cos(a) * dist, y = hy + Math.sin(a) * dist * 0.8 + Math.sin(t * 2 + i) * 2;
      const sz = Math.max(1, Math.round((2.2 - life * 1.2) * S));
      g.globalAlpha = life > 0.75 ? (1 - life) * 4 : 1;
      p.rect(x, y, sz, sz, ["#ffb0c8", "#fff0f4", "#ffd27a", "#ff7aa8"][i % 4]);
      g.globalAlpha = 1;
    }
  }
}

/** 刀：先在鏡中出現，再刺進身體左邊；傷口流血。u＝出現了幾秒（9＝早就插好了）。 */
function drawKnife(p, g, cx, by, hy, R, S, t, u) {
  const wx = cx - R * 0.95, wy = by - R * 0.6; // 傷口
  let x = wx, y = wy, alpha = 1;
  if (u < 0.6) {
    const sx = cx - R * 2.6, sy = hy - R * 0.2;
    if (u < 0.35) {
      x = sx;
      y = sy + Math.sin(u * 20) * 1;
      alpha = Math.floor(u * 24) % 2 ? 0.4 : 1; // 一閃一閃地浮現
    } else {
      const e = ((u - 0.35) / 0.25) ** 2;
      x = sx + (wx - sx) * e;
      y = sy + (wy - sy) * e;
    }
  }
  if (u >= 0.6) {
    // 血：沿著身體往下流，再一滴一滴滴下來
    p.rect(wx - 1, wy, 2 * S, Math.round(R * 0.45), "#c0001e");
    p.rect(wx - 1, wy, S, Math.round(R * 0.3), "#ff4a5e");
    for (let i = 0; i < 3; i += 1) {
      const yy = (t * 12 + i * 7) % (R * 0.9);
      p.rect(wx - 1, wy + R * 0.45 + yy, S, 2 * S, "#e0102e");
    }
    if (u < 0.8) {
      g.globalAlpha = 1 - (u - 0.6) / 0.2;
      p.disc(wx, wy, R * 0.5, "#ff1e3c");
      g.globalAlpha = 1;
    }
  }
  g.globalAlpha = alpha;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(-1, 1); // 刀柄朝左上
  drawToken(p, "knife", 0, 0, t, S * 1.4, true);
  g.restore();
  g.globalAlpha = 1;
}

/** 鎖鏈：好幾條從鏡子邊緣過來纏住身體，一條勒緊頭。 */
function drawChains(p, cx, by, hx, hy, R, S, k, u) {
  const e = easeOut(clamp(u / 0.9));
  const link = (x, y, i) => {
    if (i % 2) {
      p.rect(x - 2 * S, y - S, 4 * S, 2 * S, "#7a7090");
      p.rect(x - 2 * S, y - S, 4 * S, S, "#c8bce0");
    } else {
      p.frame(x - 2 * S, y - 2 * S, 4 * S, 4 * S, "#c8bce0");
      p.frame(x - 2 * S + 1, y - 2 * S + 1, 4 * S - 2, 4 * S - 2, "#5a5070");
    }
  };
  // 身上斜掛三條
  for (let c = 0; c < 3; c += 1) {
    const dir = c % 2 ? 1 : -1;
    const off = (1 - e) * R * 3.2 * dir;
    const y0 = by - R * 1.25 + c * R * 0.4, y1 = by - R * 0.55 + c * R * 0.35;
    const steps = 12;
    for (let i = 0; i <= steps; i += 1) {
      const v = i / steps;
      const x = cx - R * 1.8 + v * R * 3.6 + off;
      const y = (c % 2 ? y1 + (y0 - y1) * v : y0 + (y1 - y0) * v);
      link(x, y, i);
    }
  }
  // 頭上勒緊的那條
  const yy = hy - R * 0.12 - (1 - e) * R * 2.2;
  const w = R * k * 1.2;
  for (let i = 0; i <= 10; i += 1) link(hx - w + (i / 10) * w * 2, yy, i);
}

/** 鑰匙孔：先是彩色，下一秒變黑，彩色像液體一樣往外潑散。 */
function drawKeyhole(p, g, cx, by, hx, hy, R, S, t, u, pal) {
  const kx = cx, ky = by - R * 1.0;
  const r = R * 0.22;
  const colored = u < 1.0;
  const fill = (yy, i) => (colored ? pal[(Math.floor(yy * 0.4 - t * 6) % pal.length + pal.length) % pal.length] : "#000000");
  p.disc(kx, ky, r + 1, colored ? "#ffffff" : "#2a1636");
  p.disc(kx, ky, r, fill(0));
  for (let j = 0; j < R * 0.45; j += 1) {
    const hw = r * 0.5 + (j / (R * 0.45)) * r * 0.6;
    p.rect(kx - hw - 1, ky + r * 0.6 + j, hw * 2 + 2, 1, colored ? "#ffffff" : "#2a1636");
    p.rect(kx - hw, ky + r * 0.6 + j, hw * 2, 1, fill(j));
  }
  // 潑出去的液體：變黑那一下一大片，之後一直慢慢往外散
  const drops = (count, life0, speed, size) => {
    for (let i = 0; i < count; i += 1) {
      const life = (life0 + i / count) % 1;
      const a = i * 2.39996;
      const fromHead = i % 3 !== 0;
      const ox = fromHead ? hx : kx, oy = fromHead ? hy : ky;
      const dist = (fromHead ? R * 0.8 : r) + life * R * speed;
      const x = ox + Math.cos(a) * dist, y = oy + Math.sin(a) * dist + life * life * R * 0.4;
      const sz = Math.max(1, Math.round(size * (1 - life) * S));
      p.disc(x, y, sz, pal[i % pal.length]);
    }
  };
  if (u >= 1.0 && u < 2.4) {
    const v = (u - 1.0) / 1.4;
    for (let i = 0; i < 26; i += 1) {
      const a = i * 2.39996;
      const fromHead = i % 3 !== 0;
      const ox = fromHead ? hx : kx, oy = fromHead ? hy : ky;
      const dist = R * (0.6 + easeOut(v) * 2.0);
      const sz = Math.max(1, Math.round(3 * (1 - v) * S));
      p.disc(ox + Math.cos(a) * dist, oy + Math.sin(a) * dist * 0.85 + v * v * R * 0.5, sz, pal[i % pal.length]);
    }
  }
  if (u >= 1.0) drops(10, t * 0.3, 1.4, 2.2);
}

/** 信物的小圖示（中心在 x,y，大約 12×12，s 是倍率）。 */
export function drawToken(p, id, x, y, t = 0, s = 1, stuck = false) {
  const g = p.g;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(s, s);
  const r = (a, b, w, h, c) => p.rect(a, b, w, h, c);
  switch (id) {
    case "knife": {
      // 刀尖在 (0,0)，刀身往右上；沒插進去時整把置中
      const o = stuck ? 0 : -6;
      g.translate(o, -o);
      for (let i = 0; i < 9; i += 1) {
        r(i, -i - 1, 2, 2, "#d8e2ee");
        r(i + 1, -i - 1, 1, 1, "#ffffff");
        r(i, -i, 1, 1, "#7a8698");
      }
      r(8, -12, 6, 2, "#ffd24a");
      r(10, -14, 2, 6, "#ffd24a");
      for (let i = 0; i < 5; i += 1) r(12 + i, -13 - i, 3, 2, "#7a3a20");
      break;
    }
    case "umbrella":
      for (let yy = -4; yy <= 0; yy += 1) {
        const hw = Math.round(7 * Math.sqrt(1 - (yy / 4.5) ** 2));
        r(-hw, yy, hw * 2 + 1, 1, "#ff3b5c");
      }
      r(-2, -3, 1, 4, "#ff9aac");
      r(2, -3, 1, 4, "#ff9aac");
      r(0, 0, 1, 6, "#2a1a24");
      r(-1, 5, 1, 1, "#2a1a24");
      break;
    case "match":
      r(0, -1, 1, 8, "#e6c48a");
      r(-1, -3, 3, 3, "#b8202e");
      r(0, -6 + Math.round(Math.sin(t * 12)), 1, 3, "#ffd84a");
      r(-1, -4, 3, 1, "#ff8a00");
      break;
    case "chain":
      for (let i = -2; i <= 2; i += 1) {
        if (i % 2) r(i * 3 - 1, -1, 3, 1, "#a89cc4");
        else p.frame(i * 3 - 2, -2, 4, 3, "#c8bce0");
      }
      break;
    case "key":
      p.frame(2, -2, 4, 4, "#ffd24a");
      r(-5, -1, 7, 1, "#ffd24a");
      r(-5, 0, 1, 2, "#ffd24a");
      r(-3, 0, 1, 1, "#ffd24a");
      break;
    case "mirror":
      r(-2, -3, 3, 1, "#e8fbff");
      r(-2, -2, 4, 2, "#a8f0ff");
      r(-1, 0, 3, 2, "#6ab8ff");
      r(0, 2, 1, 1, "#6ab8ff");
      break;
    case "seed":
      p.oval(0, 1, 2, 3, "#8a5a2a");
      r(0, -1, 1, 1, "#c89a5a");
      r(0, -4, 1, 3, "#3fd06a");
      r(1, -4, 2, 1, "#9cff7a");
      break;
    case "flower":
      for (let i = 0; i < 5; i += 1) {
        const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
        p.disc(Math.round(Math.cos(ang) * 3), Math.round(Math.sin(ang) * 3), 2, i % 2 ? "#ffb0c8" : "#ff7aa8");
      }
      p.disc(0, 0, 1, "#ffd27a");
      break;
    case "feather":
      for (let i = 0; i < 9; i += 1) {
        const w = Math.round(2.5 * Math.sin((i / 8) * Math.PI));
        r(-w + Math.round(i * 0.3) - 1, i - 4, w * 2 + 1, 1, "#efe8ff");
      }
      for (let i = 0; i < 10; i += 1) r(Math.round(i * 0.3) - 1, i - 4, 1, 1, "#9a8ad8");
      break;
  }
  g.restore();
}
