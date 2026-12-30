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
 *     flower 花（人群）           頭慢慢開成一朵花；顏色跟第一段一樣流動，而且流到身上，身體也有顏色在流
 *     mirror 碎鏡（裂開的鏡子）   先是鏡子裂開，下一秒人影跟著裂開；顏色只在裂縫裡
 *   第三段（現在）→ 人格：
 *     match 火柴（深夜書桌）      頭上有顏色的地方誇張地變成火焰往外冒（頭的形狀不變）
 *     key 鑰匙（三扇門）          身體中央出現彩色鑰匙孔，下一秒變黑，彩色像液體一樣往外潑散
 *     sun 朝陽（日出的山頂）      身後升起一圈像日出的光，花瓣往四周飄，顏色變亮
 *
 *   drawSoul(g, cx, by, t, marks, { s, hitAt })
 *     g：canvas 2D context　cx：中心 x　by：身體最下緣 y
 *     marks：選過的信物（依節點順序）　s：大小倍率
 *     hitAt：最後一個信物出現的時間（秒），用來播出場動畫
 */
import { Pen } from "./pixel.js";

// 還沒選之前：多種顏色一塊一塊地流動
const BASE = ["#ff2a2a", "#ff8a1e", "#2a2ad8", "#3ad8f0"];
// 第一段選完之後：整個人影只用這一組顏色，由暗（黑）到亮排好，顏色用漸層一片一片地流動
const RAMP = {
  seed: ["#0a0610", "#141c5a", "#1e2fa8", "#2f6ae0", "#3ab8f0", "#9ae8ff", "#e8fbff"], // 冷色
  feather: ["#0a0610", "#4a0812", "#a8142a", "#ec3a22", "#ff8a1e", "#ffc848", "#fff2c8"], // 暖色
  umbrella: ["#0a0610", "#14286a", "#1a7ab8", "#22b878", "#7ae04a", "#ffb83a", "#ff6a2a"], // 冷暖都有＋綠
  none: ["#0a0610", "#2a2ad8", "#3ad8f0", "#ff8a1e", "#ff2a2a", "#fff6ec"]
};
const INNER = ["seed", "feather", "umbrella"], OUTER = ["knife", "flower", "mirror"], PERSONA = ["match", "key", "sun"];
const BODY = "#0a0610", RIM = "#8a2ab0";
const WHITE = [255, 246, 236], INK = [10, 6, 16];

// 刀的尖刺：[角度（0＝右，往下為正）, 長度（R 的倍數）, 寬度（弧度）]；尖刺之間會連起來，不是一根一根插在圓上
const D = Math.PI / 180;
const SPIKES = [
  [-62 * D, 1.35, 0.34], // 右上，最長
  [27 * D, 1.15, 0.34], // 右下
  [-160 * D, 0.75, 0.38], // 左
  [150 * D, 0.7, 0.38], // 左下
  [-112 * D, 0.62, 0.32], // 左上
  [100 * D, 0.45, 0.36] // 下
];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BASE_RGB = BASE.map(hex);
const RAMP_RGB = Object.fromEntries(Object.entries(RAMP).map(([k, v]) => [k, v.map(hex)]));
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

  // 這個人的顏色（第一段決定）：之後所有效果都只用這一組
  const rampHex = RAMP[L.inner ?? "none"];
  const ramp = RAMP_RGB[L.inner ?? "none"];
  const RL = ramp.length;
  const rc = (v) => ramp[Math.max(0, Math.min(RL - 1, Math.floor(v * RL)))];
  const bright1 = rampHex.slice(Math.ceil(RL / 2)); // 亮的那幾個
  const flowHex = (i) => rampHex[2 + ((Math.floor(t * 2 + i) % (RL - 2)) + (RL - 2)) % (RL - 2)];

  // ── 參數 ──
  let speed = [1, 0.85, 0.6, 0.5][n];
  if (L.outer === "knife") speed *= 0.5;
  const frozen = u >= 0 && u < 0.35; // 打中那一下：頭頓住
  const tt = (frozen ? hitAt : t) * speed;
  let amp = [1, 0.7, 0.35, 0.3][n];
  const knifeG = L.outer === "knife" ? (anim("knife") ? clamp((u - 0.6) / 0.5) : 1) : 0;
  // 花：頭慢慢開成一朵花，顏色也流到身上
  const bloomG = L.outer === "flower" ? (anim("flower") ? easeOut(clamp((u - 0.2) / 1.2)) : 1) : 0;
  // 碎鏡：頭從上面裂成 V 字，左右兩半往外倒開（0＝還沒裂，1＝完全裂開）
  const crackA = L.outer === "mirror" ? (anim("mirror") ? easeOut(clamp((u - 0.55) / 0.4)) : 1) : 0;
  const cracked = crackA > 0;
  amp *= 1 - 0.8 * knifeG;
  // 第一段剛選完：新顏色從頭的中間往外換過去
  const wipe = L.inner ? (anim(L.inner) ? easeOut(clamp(u / 1.2)) * R * 2.4 : 1e9) : -1;
  const fireG = L.persona === "match" ? (anim("match") ? clamp(u / 0.6) * (1 + 0.4 * Math.max(0, 1 - Math.abs(u - 0.6) * 3)) : 1) : 0;
  const bright = L.persona === "sun" ? (anim("sun") ? clamp(u / 1.2) : 1) : 0;

  const radAt = (ang, dy) => {
    let r = R * (1 + amp * (0.13 * Math.sin(3 * ang + tt * 1.7) + 0.09 * Math.sin(5 * ang - tt * 2.3) + 0.06 * Math.sin(7 * ang + tt * 3.1)));
    if (!L.outer || L.outer === "mirror") {
      const up = Math.max(0, -Math.sin(ang));
      r += R * 0.3 * up ** 2 * (0.55 + 0.45 * Math.sin(t * 4.5 + ang * 6)) * (n < 2 ? 1 : 0.5);
    }
    if (knifeG) {
      // 爆裂的形狀：中間不再是圓的，尖刺之間用一層薄膜連起來
      const core = R * (0.6 + 0.08 * Math.sin(3 * ang + 0.7) + 0.05 * Math.sin(5 * ang - 1));
      let mx = 0, sum = 0;
      for (const [a0, len, w] of SPIKES) {
        let da = Math.abs(ang - a0);
        if (da > Math.PI) da = Math.PI * 2 - da;
        const v = R * len * Math.max(0, 1 - da / w) ** 1.5;
        sum += v;
        mx = Math.max(mx, v);
      }
      const spiky = core + mx + 0.3 * (sum - mx);
      r = r + (spiky - r) * knifeG;
    }
    if (bloomG) {
      // 六片圓圓的花瓣，慢慢轉
      const petal = R * (0.7 + 0.45 * (0.5 + 0.5 * Math.cos(6 * (ang - t * 0.06))) ** 0.5);
      r = r + (petal - r) * bloomG * 0.92;
    }
    return r;
  };

  // 頭上某一點的顏色（null＝黑）
  const colorAt = (dx, dy, d, rad, ang) => {
    const q = 20 / R;
    const X = dx * q, Y = dy * q + tt * 9; // 一直往上流
    const warp = Math.sin(Y * 0.09 + tt * 0.7) * 6 + Math.sin(X * 0.07 - tt * 0.5) * 4;
    // 還沒選、或第一段的新顏色還沒換到這裡：多種顏色一塊一塊流
    if (d > wipe) {
      const n1 = Math.sin((X + warp) * 0.2) + Math.sin((Y - warp) * 0.16) + 0.7 * Math.sin((X - Y) * 0.12 + tt * 0.9);
      if (n1 > 2.05) return WHITE;
      if (n1 > 0.45) {
        const n2 = Math.sin(X * 0.09 - tt * 0.35) + Math.sin(Y * 0.07 + tt * 0.25) + 0.5 * n1;
        return BASE_RGB[Math.floor(((n2 + 2.5) / 5) * BASE.length * 1.5) % BASE.length];
      }
      return null;
    }
    let v;
    const r0 = d / rad;
    if (knifeG > 0) {
      // 由內往外：中間最亮，顏色一片一片往外流到尖刺的尖端
      const wave = 0.5 + 0.5 * Math.sin(r0 * 5.5 - t * 2.2 + 0.8 * Math.sin(ang * 2 + t * 0.5));
      v = (1 - r0) * 0.7 + wave * 0.45 - 0.12;
    } else {
      // 像火一樣往上流的漸層
      const f = (Math.sin((X + warp) * 0.17) + Math.sin((Y - warp) * 0.13) + 0.6 * Math.sin((X - Y) * 0.1 + tt * 0.9)) / 2.6;
      v = (f + 0.32) / 1.15; // 有顏色的面積大一點
    }
    v += 0.15 * bright;
    if (v <= 1 / RL) return null;
    return rc(Math.min(0.999, v));
  };

  // ── 身後：日出的光（花），用這個人自己的顏色 ──
  if (bright > 0) {
    const grow = anim("sun") ? easeOut(clamp(u / 1.4)) : 1;
    g.save();
    g.globalAlpha = 0.22;
    p.disc(hx, hy, R * 1.6 * grow, rampHex[RL - 1]);
    p.disc(hx, hy, R * 1.25 * grow, rampHex[RL - 2]);
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + t * 0.08;
      const len = R * (1.6 + 0.5 * Math.sin(t * 1.3 + i * 2)) * grow;
      g.globalAlpha = 0.45;
      const c = bright1[i % bright1.length];
      p.line(hx, hy, hx + Math.cos(a) * len, hy + Math.sin(a) * len, c);
      p.line(hx + 1, hy, hx + 1 + Math.cos(a) * len, hy + Math.sin(a) * len, c);
    }
    g.restore();
    if (anim("sun") && u < 1) {
      g.globalAlpha = 1 - u;
      p.ring(hx, hy, R * (0.5 + u * 2.2), rampHex[RL - 1]);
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
  if (bloomG > 0) {
    // 顏色從脖子往下流到身上
    const y0 = Math.round(hy + R * 0.5), reach = y0 + bloomG * R * 2.4;
    for (let y = y0; y < by && y < reach; y += 1) {
      for (let x = Math.round(cx - R * 1.9); x <= cx + R * 1.9; x += 1) {
        const ex = (x - cx) / (R * 1.9 - 1), ey = (y - (by + R * 0.5 + 1)) / (R * 1.9 - 1);
        const inNeck = Math.abs(x - cx) < R * 0.33 && y < by - R * 1.3;
        if (!inNeck && ex * ex + ey * ey > 1) continue;
        const q = 20 / R;
        const X = (x - hx) * q, Y = (y - hy) * q + tt * 9;
        const warp = Math.sin(Y * 0.09 + tt * 0.7) * 6 + Math.sin(X * 0.07 - tt * 0.5) * 4;
        const f = (Math.sin((X + warp) * 0.17) + Math.sin((Y - warp) * 0.13) + 0.6 * Math.sin((X - Y) * 0.1 + tt * 0.9)) / 2.6;
        const v = (f + 0.25) / 1.15 - Math.max(0, (y - (reach - R * 0.6)) / (R * 0.6)) * 0.5;
        if (v <= 1 / RL) continue;
        const c2 = rc(Math.min(0.999, v));
        p.px(x, y, `rgb(${c2[0]},${c2[1]},${c2[2]})`);
      }
    }
  }

  // ── 頭：每個像素算一次 ──
  const N = Math.ceil(R * 4.6);
  const ox = N / 2, oy = N * 0.6;
  const { c, g: bg, img } = buffer(N);
  const d8 = img.data;
  d8.fill(0);
  // 裂開：以頭的下方為支點，左半邊往左倒、右半邊往右倒。
  // 像一顆球被剖開：上面裂出一個 V 字開口（看得到後面），兩半的切面露出這個人的顏色。
  const theta = 0.5 * crackA;
  const PIVY = 0.85 * R;
  const cT = Math.cos(theta), sT = Math.sin(theta);
  const jag = (yy) => (Math.sin(yy * 0.9) > 0 ? 1 : -1) * 1.1 * Math.max(1, s);
  const inside = (x, y) => Math.hypot(x, y) <= radAt(Math.atan2(y, x), y);
  const unrot = (x, y, dir) => {
    // 把畫面上的點轉回「還沒倒開」時的位置（dir＝1 左半邊，-1 右半邊）
    const rx = x, ry = y - PIVY;
    return [rx * cT - dir * ry * sT, dir * rx * sT + ry * cT + PIVY];
  };
  // 切面的寬度：像半圓形的剖面，中間最寬、上下收窄；倒得越開看到越多
  const faceW = (ly) => R * 1.1 * sT * Math.sqrt(Math.max(0, 1 - (ly / (R * 1.05)) ** 2)) + (sT > 0.05 ? 1 : 0);
  const faceCol = (ly, k, side) => {
    const v = 0.58 + 0.2 * Math.sin((ly * 0.3) / Math.max(0.5, s) - t * 2.5) + 0.12 * (1 - k) - (side < 0 ? 0.14 : 0) + 0.1 * bright;
    return rc(Math.max(1.01 / RL, Math.min(0.999, v)));
  };

  // 第一輪：算出頭上每一格是透明、黑色、還是有顏色
  const kind = new Uint8Array(N * N); // 0 透明　1 黑　2 有顏色
  const cols = new Array(N * N);
  for (let y = 0; y < N; y += 1) {
    const dy = y - oy + 0.5;
    for (let x = 0; x < N; x += 1) {
      const dx = x - ox + 0.5;
      const i = y * N + x;
      if (cracked) {
        const [lx, ly] = unrot(dx, dy, 1);
        const [rx, ry] = unrot(dx, dy, -1);
        const inL = inside(lx, ly), inR = inside(rx, ry);
        const jl = jag(ly), jr = jag(ry);
        if (inL && lx < jl) kind[i] = 1; // 左半邊
        else if (inR && rx >= jr) kind[i] = 1; // 右半邊
        else if (inL && lx - jl < faceW(ly)) {
          kind[i] = 2; // 左半邊的切面（比較亮）
          cols[i] = faceCol(ly, (lx - jl) / faceW(ly), 1);
        } else if (inR && jr - rx < faceW(ry)) {
          kind[i] = 2; // 右半邊的切面（比較暗）
          cols[i] = faceCol(ry, (jr - rx) / faceW(ry), -1);
        }
        continue;
      }
      const d = Math.hypot(dx, dy);
      if (d > R * 2.3) continue;
      const ang = Math.atan2(dy, dx);
      const rad = radAt(ang, dy);
      if (d > rad) continue;
      const cc = colorAt(dx, dy, d, rad, ang);
      kind[i] = cc ? 2 : 1;
      cols[i] = cc;
    }
  }

  // 第二輪：畫出來。火柴的話，有顏色的地方像著火一樣扭動、往上竄
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : kind[y * N + x]);
  const S1 = Math.max(1, s);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const i = y * N + x;
      let k = kind[i], col = k === 2 ? cols[i] : k === 1 ? INK : null;
      if (fireG > 0) {
        // 扭動：每一排一起左右晃、往下取樣（看起來就是整團往上竄）
        const wob = Math.round((Math.sin((y * 0.32) / S1 + t * 7) * 1.4 + Math.sin((y * 0.71) / S1 - t * 11) * 0.7) * S1);
        const lift = Math.round((0.5 + 0.5 * Math.sin((x * 0.25) / S1 + t * 6)) * 1.5 * S1);
        const core = at(x + wob, y + lift) === 2;
        // 外面那一層火：往上竄的高度沿著 x 慢慢起伏
        const F = R * 0.7 * fireG * (0.55 + 0.3 * Math.sin((x * 0.28) / S1 + t * 6) + 0.18 * Math.sin((x * 0.6) / S1 - t * 9));
        let q = -1;
        if (!core) {
          // 旁邊有火芯：外面包一圈火
          const R2 = Math.round(2 * S1);
          for (let o = 1; o <= R2 && q < 0; o += 1) if (at(x + wob - o, y + lift) === 2 || at(x + wob + o, y + lift) === 2 || at(x + wob, y + lift - o) === 2) q = 0.15;
        }
        if (!core && q < 0) {
          for (let st = 1; st <= 6; st += 1) {
            const sy = Math.round(y + (F * st) / 6);
            const sw = Math.round(wob * (0.8 + st * 0.12));
            if (at(x + sw, sy) === 2 || at(x + sw - 1, sy) === 2 || at(x + sw + 1, sy) === 2) {
              q = st / 6;
              break;
            }
          }
        }
        if (core) col = rc(0.46); // 火的芯：深色、一整片
        else if (q > 0) col = rc(q > 0.8 ? 0.7 : 0.86); // 外面的火：亮色，尖端暗一點
      }
      if (!col) continue;
      d8[i * 4] = col[0];
      d8[i * 4 + 1] = col[1];
      d8[i * 4 + 2] = col[2];
      d8[i * 4 + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);
  const shake = u >= 0 && u < 0.5 ? Math.round(Math.sin(u * 60) * 1.2) : 0;
  g.drawImage(c, Math.round(hx - ox) + shake, Math.round(hy - oy));

  // ── 第二層：外形的道具 ──
  if (L.outer === "knife") drawKnife(p, g, cx, by, hy, R, S, t, anim("knife") ? u : 9);
  if (cracked && L.persona !== "key") {
    // 身體也從下面裂開，裂縫越往下越寬，裡面是這個人的顏色（選了鑰匙之後，這些顏色會變成鑰匙孔）
    const apex = by - R * 1.0, xc = cx + R * 0.08;
    for (let yy = Math.round(apex); yy < by; yy += 1) {
      const f = (yy - apex) / (by - apex);
      const w = f * R * 0.5 * crackA + (Math.sin(yy * 0.9) > 0 ? 1 : 0);
      const x0 = xc + Math.sin(yy * 0.45) * 1.2;
      for (let xx = Math.round(x0 - w); xx <= Math.round(x0 + w); xx += 1) {
        const v = 0.42 + 0.3 * (1 - Math.abs(xx - x0) / (w + 0.5)) + 0.22 * Math.sin(yy * 0.4 - t * 3);
        const c2 = rc(Math.min(0.999, Math.max(1.01 / RL, v)));
        p.px(xx, yy, `rgb(${c2[0]},${c2[1]},${c2[2]})`);
      }
    }
    // 旁邊的小碎片
    for (const [ox2, oy2] of [[-0.55, -0.55], [-0.45, -0.25], [0.7, -0.05]]) p.rect(cx + R * ox2, by + R * oy2, Math.max(1, S), 2 * S, rampHex[RL - 2]);
  }

  // ── 第三層：人格 ──
  if (L.persona === "key") drawKeyhole(p, g, cx, by, hx, hy, R, S, t, anim("key") ? u : 9, rc, RL);
  if (L.persona === "sun") {
    // 花瓣往四周飄（這個人的亮色）
    for (let i = 0; i < 16; i += 1) {
      const life = (t * 0.22 + i / 16) % 1;
      const a = i * 2.4 + Math.sin(t * 0.5 + i) * 0.3;
      const dist = R * (1.0 + life * 1.7) * (anim("sun") ? easeOut(clamp(u / 1.2)) : 1);
      const x = hx + Math.cos(a) * dist, y = hy + Math.sin(a) * dist * 0.8 + Math.sin(t * 2 + i) * 2;
      const sz = Math.max(1, Math.round((2.2 - life * 1.2) * S));
      g.globalAlpha = life > 0.75 ? (1 - life) * 4 : 1;
      p.rect(x, y, sz, sz, bright1[i % bright1.length]);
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

/**
 * 鑰匙孔：身上的顏色先變成一個彩色的鑰匙孔，下一秒顏色炸出來，
 * 變成一大片一大片潑濺的顏料（身上、頭上、四周），鑰匙孔變成黑色。
 */
const SPLATS = [
  // [相對位置 x, y（R 的倍數，以鑰匙孔為準）, 大小, 種子]
  [-0.95, -0.05, 0.55, 1], [0.95, 0.05, 0.62, 2], [-0.15, 0.35, 0.42, 3], [0.35, -0.45, 0.35, 4],
  [1.75, -0.2, 0.22, 5], [-1.7, -0.1, 0.2, 6],
  // 頭上
  [-0.35, -2.45, 0.72, 7], [-1.25, -3.2, 0.18, 8], [0.95, -2.9, 0.16, 9]
];
const h1 = (n) => ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;

function splat(p, x0, y0, r, seed, rc, RL) {
  // 不規則的潑濺形狀：幾個圓圓的瓣，再加幾根長長的尖
  const lobes = 9;
  const shape = (ang) => {
    let rr = r * 0.55;
    for (let k = 0; k < lobes; k += 1) {
      const a0 = (k / lobes) * Math.PI * 2 + h1(seed * 10 + k) * 0.6;
      let da = Math.abs(ang - a0) % (Math.PI * 2);
      if (da > Math.PI) da = Math.PI * 2 - da;
      const len = h1(seed * 20 + k) > 0.78 ? r * (0.9 + h1(seed + k) * 0.5) : r * (0.25 + h1(seed * 3 + k) * 0.3);
      rr = Math.max(rr, r * 0.55 + len * Math.max(0, 1 - da / 0.45) ** 1.1);
    }
    return rr;
  };
  const M = Math.ceil(r * 2.2);
  for (let yy = -M; yy <= M; yy += 1) {
    for (let xx = -M; xx <= M; xx += 1) {
      const d = Math.hypot(xx, yy);
      const sh = shape(Math.atan2(yy, xx));
      if (d > sh) continue;
      const v = d / sh < 0.55 ? 0.82 : 0.62; // 兩個色調就好，像潑上去的顏料
      const c = rc(Math.max(1.01 / RL, Math.min(0.999, v)));
      p.px(x0 + xx, y0 + yy, `rgb(${c[0]},${c[1]},${c[2]})`);
    }
  }
}

function drawKeyhole(p, g, cx, by, hx, hy, R, S, t, u, rc, RL) {
  const kx = cx, ky = by - R * 0.95;
  const r = R * 0.32;
  const colored = u < 1.0;
  const fillAt = (yy) => {
    if (!colored) return "#000000";
    const c = rc(Math.min(0.999, 0.55 + 0.35 * Math.sin(yy * 0.5 - t * 5)));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  };
  // 炸出來的潑濺顏料（炸完之後就留在那裡）
  if (u >= 1.0) {
    const k = easeOut(clamp((u - 1.0) / 0.3));
    for (const [sx, sy, sr, seed] of SPLATS) splat(p, Math.round(kx + sx * R * k), Math.round(ky + sy * R * (sy < -1 ? 1 : k)), Math.max(1, sr * R * k), seed, rc, RL);
  }
  // 鑰匙孔
  p.disc(kx, ky, r, fillAt(0));
  for (let j = 0; j < R * 0.6; j += 1) {
    const hw = r * 0.45 + (j / (R * 0.6)) * r * 0.5;
    p.rect(kx - hw, ky + r * 0.7 + j, hw * 2, 1, fillAt(j));
  }
  // 炸開那一下：顏色一滴一滴飛出去
  if (u >= 1.0 && u < 2.2) {
    const v = (u - 1.0) / 1.2;
    g.globalAlpha = 1 - v;
    for (let i = 0; i < 10; i += 1) {
      const a = i * 2.39996;
      const dist = R * (0.9 + easeOut(v) * 2.2);
      const c = rc(0.72);
      p.disc(kx + Math.cos(a) * dist, ky + Math.sin(a) * dist * 0.8 + v * v * R * 0.6, Math.max(1, Math.round(2 * (1 - v) * S)), `rgb(${c[0]},${c[1]},${c[2]})`);
    }
    g.globalAlpha = 1;
  }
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
    case "sun":
      p.disc(0, 0, 3, "#ffd27a");
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        p.px(Math.round(Math.cos(a) * 5), Math.round(Math.sin(a) * 5), "#ffb0c8");
      }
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
