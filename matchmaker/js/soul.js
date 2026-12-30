/**
 * 心中的人影：黑色的身體，頭是一團一直變形、變色的東西。
 * 選過的經歷（信物）會改變頭的樣子，信物也會留在人影身上。
 *
 *   drawSoul(g, cx, by, t, marks, { s, hitAt })
 *     g：canvas 2D context　cx：中心 x　by：身體最下緣 y
 *     marks：信物 id 陣列（見 data.js TOKENS）　s：大小倍率（1＝電視上的大小）
 *     hitAt：最後一個信物打中的時間（秒），打中那一下頭會頓住、抖一下
 */
import { Pen } from "./pixel.js";

const BASE = ["#ff3355", "#ff8a2a", "#ffd84a", "#46e0a8", "#38a8ff", "#8f5cff", "#ff4fd0"];
const TINT = {
  knife: ["#ff1e3c", "#8a0018", "#ffc2cc"],
  umbrella: ["#ffb347", "#ff7aa8", "#ffe6a0"],
  match: ["#ff3b1e", "#ff8a00", "#ffe14a"],
  chain: ["#3a2a5a", "#6a5a8a", "#24183a"],
  key: ["#ffe98a", "#ffc83a", "#fff6d0"],
  mirror: ["#a8f0ff", "#6ab8ff", "#e8fbff"],
  seed: ["#7cff6a", "#2fbf5a", "#d8ff9a"],
  feather: ["#e8e0ff", "#b8a8ff", "#ffffff"]
};
const BODY = "#0c0812", RIM = "#6a4aa0", EDGE = "#1a0b24";
const WHITE = [255, 246, 236], INK = [10, 6, 16];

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
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgbCache = new Map();
const rgb = (h) => rgbCache.get(h) ?? (rgbCache.set(h, hex(h)), rgbCache.get(h));

export const soulHead = (cx, by, s = 1) => ({ x: cx, y: by - 2.45 * 20 * s, r: 20 * s });
export const soulWrist = (cx, by, s = 1) => ({ x: Math.round(cx + 30 * s), y: Math.round(by - 3) });

/** 信物會插在／停在人影身上的哪裡（飛過去的終點）。 */
export function soulAnchor(id, cx, by, s = 1) {
  const h = soulHead(cx, by, s);
  const R = h.r;
  return (
    {
      knife: { x: h.x + R * 0.8, y: h.y + R * 0.1 },
      umbrella: { x: h.x, y: h.y - R * 1.8 },
      match: { x: h.x, y: h.y - R * 0.9 },
      chain: { x: cx, y: by - R * 0.6 },
      key: { x: cx, y: by - R * 0.8 },
      mirror: { x: h.x - R * 1.3, y: h.y },
      seed: { x: h.x, y: h.y - R * 0.95 },
      feather: { x: h.x + R * 1.2, y: h.y - R * 0.4 }
    }[id] ?? h
  );
}

// 流動金屬（鏡子裡的人影）：底是黑的，紅、橘、藍、青像液態金屬的反光一樣流過去
const METAL = ["#ff2a2a", "#ff8a1e", "#2a2ad8", "#3ad8f0"];

export function drawSoul(g, cx, by, t, marks = [], { s = 1, hitAt = -99, metal = false, rim = RIM } = {}) {
  const p = new Pen(g);
  const has = (id) => marks.filter((m) => m === id).length;
  const R = 20 * s;
  const sinceHit = t - hitAt;
  const shake = sinceHit < 0.5 ? Math.round(Math.sin(sinceHit * 60) * 1.2) : 0;
  cx = Math.round(cx) + shake;
  by = Math.round(by);
  const hx = cx, hy = Math.round(by - 2.45 * R);

  // ── 身體 ──
  g.save();
  g.beginPath();
  g.rect(cx - R * 3, by - R * 2, R * 6, R * 2);
  g.clip();
  p.oval(cx, by + R * 0.5, R * 1.9 + 1, R * 1.9 + 1, rim);
  p.oval(cx, by + R * 0.5 + 1, R * 1.9, R * 1.9, BODY);
  g.restore();
  p.rect(cx - R * 0.35, hy + R * 0.5, R * 0.7, R * 0.9, BODY);

  // ── 頭：每個像素算一次 ──
  const k = 1 - 0.15 * Math.min(1, has("knife")) + 0.12 * Math.min(1, has("umbrella"));
  let sp = (has("knife") ? 0.35 : 1) * (has("chain") ? 0.45 : 1);
  if (sinceHit < 0.6) sp = 0;
  const tt = (sinceHit < 0.6 ? hitAt : t) * sp + (sinceHit < 0.6 ? 0 : 0);
  const amp = has("umbrella") ? 0.5 : 1;
  const pal = metal ? [...METAL, ...marks.flatMap((m) => (TINT[m] ?? []).slice(0, 2))] : marks.length ? [...BASE.slice(0, Math.max(1, 7 - marks.length * 2)), ...marks.flatMap((m) => TINT[m] ?? [])] : BASE;
  const palRGB = pal.map(rgb);
  const edge = rgb(EDGE);
  const N = Math.ceil(R * 4.2);
  const ox = N / 2, oy = N * 0.6;
  const { c, g: bg, img } = buffer(N);
  const d8 = img.data;
  d8.fill(0);
  const sliced = has("mirror"), spikes = has("knife"), flame = has("match"), squeeze = has("chain");
  for (let y = 0; y < N; y += 1) {
    const dyRaw = y - oy + 0.5;
    const band = Math.floor((dyRaw + 400) / (5 * s + 1));
    const shift = sliced ? (band % 2 ? 1 : -1) * 1.6 * s * (0.6 + 0.4 * Math.sin(t * 2)) : 0;
    for (let x = 0; x < N; x += 1) {
      const dx = x - ox + 0.5 + shift, dy = dyRaw;
      const d = Math.hypot(dx, dy);
      if (d > R * 2) continue;
      const ang = Math.atan2(dy, dx);
      let rad = R * k * (1 + amp * (0.13 * Math.sin(3 * ang + tt * 1.7) + 0.09 * Math.sin(5 * ang - tt * 2.3) + 0.06 * Math.sin(7 * ang + tt * 3.1)));
      if (spikes) rad += R * 0.34 * Math.abs(Math.sin(ang * 5 + 0.3)) ** 10;
      if (flame) {
        const up = Math.max(0, -Math.sin(ang));
        rad += R * 0.6 * up ** 3 * (0.7 + 0.3 * Math.sin(t * 11 + ang * 9));
      }
      if (squeeze) rad *= 0.9 + 0.1 * Math.abs(Math.cos(ang * 4 + tt));
      if (metal) {
        const up = Math.max(0, -Math.sin(ang));
        rad += R * 0.32 * up ** 2 * (0.55 + 0.45 * Math.sin(t * 4.5 + ang * 6));
      }
      if (d > rad) continue;
      const i = (y * N + x) * 4;
      let col;
      if (metal) {
        // 黑色為底，大片大片的顏色像火焰一樣往上流，顏色也慢慢換
        const q = 20 / R;
        const X = dx * q, Y = dy * q + tt * 9; // 一直往上流
        const warp = Math.sin(Y * 0.09 + tt * 0.7) * 6 + Math.sin(X * 0.07 - tt * 0.5) * 4;
        const n1 = Math.sin((X + warp) * 0.2) + Math.sin((Y - warp) * 0.16) + 0.7 * Math.sin((X - Y) * 0.12 + tt * 0.9);
        if (n1 > 2.05) col = WHITE;
        else if (n1 > 0.45) {
          const n2 = Math.sin(X * 0.09 - tt * 0.35) + Math.sin(Y * 0.07 + tt * 0.25) + 0.5 * n1;
          col = palRGB[Math.floor(((n2 + 2.5) / 5) * pal.length * 1.5) % pal.length];
        } else if (d > rad - 1.2 * Math.max(1, s) && n1 > -0.2) col = palRGB[0];
        else col = INK;
      } else if (d > rad - 1.2 * Math.max(1, s)) col = edge;
      else {
        const v = (d / rad) * 2.6 - tt * 0.9 + 0.5 * Math.sin(ang * 2 + tt * 0.7) + (dy / R) * 1.2;
        col = palRGB[((Math.floor(v) % pal.length) + pal.length) % pal.length];
      }
      d8[i] = col[0];
      d8[i + 1] = col[1];
      d8[i + 2] = col[2];
      d8[i + 3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);
  g.drawImage(c, Math.round(hx - ox), Math.round(hy - oy));

  // 打中那一下：白光
  if (sinceHit >= 0 && sinceHit < 0.2) {
    g.globalAlpha = 1 - sinceHit / 0.2;
    p.disc(hx, hy, R * 1.1, "#ffffff");
    g.globalAlpha = 1;
  }

  // ── 留在身上的信物 ──
  const S = Math.max(1, Math.round(s * 2) / 2);
  if (has("knife")) {
    const kx = Math.round(hx + R * k * 0.62), ky = Math.round(hy - R * 0.05);
    // 血：從傷口沿著頭往下流，再一滴一滴滴到肩膀
    p.rect(kx - 1, ky, 2 * S, Math.round(R * 0.55), "#e0102e");
    p.rect(kx - 1, ky, S, Math.round(R * 0.4), "#ff5a6e");
    for (let i = 0; i < 3; i += 1) {
      const yy = (t * 14 + i * 7) % (R * 1.1);
      p.rect(kx - 1, ky + R * 0.55 + yy, S, 2 * S, "#e0102e");
    }
    drawToken(p, "knife", kx, ky, t, S, true);
  }
  if (has("umbrella")) drawToken(p, "umbrella", hx, Math.round(hy - R * 1.75 + Math.sin(t * 2)), t, S);
  if (has("match")) {
    for (let i = 0; i < 5; i += 1) {
      const life = (t * 0.7 + i / 5) % 1;
      p.rect(hx + Math.sin(t * 3 + i * 2) * R * 0.5, hy - R * 1.2 - life * R * 1.1, S, S, life < 0.5 ? "#ffe14a" : "#ff6a2a");
    }
  }
  if (has("chain")) {
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const x = cx - R * 1.45 + u * R * 2.7, y = by - R * 1.05 + u * R * 0.9;
      if (i % 2) p.rect(x - S, y, 3 * S, S, "#a89cc4");
      else p.frame(x - S, y - S, 3 * S, 3 * S, "#c8bce0");
    }
  }
  if (has("key")) {
    // 頭上一道發光的裂縫
    const on = 0.6 + 0.4 * Math.sin(t * 5);
    g.globalAlpha = on;
    let x = hx - R * 0.1, y = hy - R * 0.8;
    for (let i = 0; i < 6; i += 1) {
      const nx = hx + (i % 2 ? 1 : -1) * R * 0.18, ny = y + R * 0.27;
      p.line(x - 1, y, nx - 1, ny, "#1a0b24");
      p.line(x + 1, y, nx + 1, ny, "#1a0b24");
      p.line(x, y, nx, ny, "#ffffff");
      x = nx;
      y = ny;
    }
    g.globalAlpha = 1;
    drawToken(p, "key", cx, by - R * 0.8, t, S);
  }
  if (has("mirror")) {
    for (let i = 0; i < 3; i += 1) {
      const a = t * 0.8 + i * 2.1;
      drawToken(p, "mirror", hx + Math.cos(a) * R * 1.5, hy + Math.sin(a) * R * 0.7, t, S * 0.5 > 1 ? S * 0.5 : 1);
    }
  }
  if (has("seed")) {
    const n = has("seed");
    for (let j = 0; j < n + 1; j += 1) {
      const dir = j === 0 ? -1 : j === 1 ? 1 : 0;
      const L = R * (0.35 + 0.1 * j);
      let x = hx + dir * R * 0.25, y = hy - R * k * 0.92;
      for (let i = 0; i < L; i += 1) {
        p.rect(x, y - i, S, S, "#3fd06a");
        x += dir * 0.35 + Math.sin(t * 2 + i * 0.4 + j) * 0.15;
      }
      p.rect(x - 2 * S, y - L, 2 * S, S, "#9cff7a");
      p.rect(x + S, y - L + S, 2 * S, S, "#9cff7a");
    }
  }
  if (has("feather")) {
    for (let i = 0; i < 7; i += 1) {
      const life = (t * 0.5 + i / 7) % 1;
      p.rect(hx + R * 0.7 + life * R * 1.3 + Math.sin(t * 2 + i) * 2, hy - R * 0.3 - life * R * 1.4, S, S, life < 0.6 ? "#efe8ff" : "#9a8ad8");
    }
    drawToken(p, "feather", Math.round(cx - R * 1.5), Math.round(by - R * 1.6 + Math.sin(t * 1.6) * 2), t, S);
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
