/**
 * 暫時的像素美術（全部用程式畫）。之後換成手繪圖時，只要改這個檔案：
 * 把對應的 draw 函式改成 drawImage(你的 PNG) 就好。
 */
import { canvas, Pen, heart, sparkle } from "./pixel.js";
import { FRAGMENT } from "./data.js";

export const FACE_W = 48;
export const FACE_H = 56;
const SKIN = "#f4c7a1", SKIN_D = "#d99f7a", INK = "#2a1a1f";

// 每個部位在臉上的範圍（手機上的碎片小圖就是從這裡裁下來的）。
export const REGION = {
  top: { x: 4, y: 0, w: 40, h: 15 },
  brow: { x: 8, y: 17, w: 32, h: 8 },
  eye: { x: 8, y: 22, w: 32, h: 14 },
  nose: { x: 16, y: 33, w: 16, h: 12 },
  mouth: { x: 12, y: 41, w: 24, h: 12 }
};

export function drawHead(p, alpha = 1) {
  p.g.globalAlpha = alpha;
  p.disc(7, 32, 3, SKIN_D);
  p.disc(41, 32, 3, SKIN_D);
  p.oval(24, 32, 17, 21, SKIN);
  p.rect(14, 52, 20, 1, SKIN_D);
  p.g.globalAlpha = 1;
}

export function drawSlotHint(p, part, t) {
  const r = REGION[part];
  const on = Math.floor(t * 3) % 2 === 0;
  for (let i = 0; i < r.w; i += 2) {
    p.px(r.x + i + (on ? 1 : 0), r.y, "#ffffff88");
    p.px(r.x + i + (on ? 0 : 1), r.y + r.h - 1, "#ffffff88");
  }
  for (let j = 0; j < r.h; j += 2) {
    p.px(r.x, r.y + j, "#ffffff88");
    p.px(r.x + r.w - 1, r.y + j, "#ffffff88");
  }
}

function dome(p, cx, baseY, rx, ry, c) {
  for (let y = -ry; y <= 0; y += 1) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2)));
    p.rect(cx - half, baseY + y, half * 2 + 1, 1, c);
  }
}

const FRAG_DRAW = {
  antenna(p, t) {
    p.line(17, 12, 13, 3, "#9aa3b5");
    p.line(31, 12, 35, 3, "#9aa3b5");
    const a = Math.floor(t * 2) % 2;
    p.disc(13, 3, 2, a ? "#ffe96b" : "#f0a020");
    p.disc(35, 3, 2, a ? "#f0a020" : "#ffe96b");
  },
  helmet(p) {
    dome(p, 24, 13, 18, 10, "#f2c230");
    p.rect(22, 4, 4, 9, "#fff2b0");
    p.rect(4, 12, 40, 3, "#c99a14");
  },
  flag(p, t) {
    p.rect(32, 0, 2, 14, "#7a4a2a");
    const f = Math.round(Math.sin(t * 6));
    p.tri(34, 1, 44, 4 + f, 34, 8, "#e83b3b");
    p.px(36, 4, "#ffd84a");
  },
  ruler(p) {
    for (const x of [9, 27]) {
      p.rect(x, 20, 12, 3, "#e8c07a");
      for (let i = 0; i < 12; i += 2) p.px(x + i, 20, "#7a5a2a");
    }
  },
  bolt(p) {
    const zig = (x, flip) => {
      const pts = [[0, 3], [3, 0], [5, 3], [8, 0], [11, 2]];
      for (let i = 0; i < pts.length - 1; i += 1) {
        const [ax, ay] = pts.at(i), [bx, by] = pts.at(i + 1);
        const X = (v) => (flip ? x + 11 - v : x + v);
        p.line(X(ax), 19 + ay, X(bx), 19 + by, "#ffd84a");
        p.line(X(ax), 20 + ay, X(bx), 20 + by, "#f0a020");
      }
    };
    zig(9, false);
    zig(28, true);
  },
  unibrow(p) {
    for (const d of [0, 1]) {
      p.line(9, 22 + d, 16, 19 + d, "#4a2a1a");
      p.line(16, 19 + d, 32, 19 + d, "#4a2a1a");
      p.line(32, 19 + d, 39, 22 + d, "#4a2a1a");
    }
    heart(p, 22, 21, "#ff6fa8");
  },
  magnifier(p) {
    for (const cx of [16, 32]) {
      p.disc(cx, 28, 5, "#7d8796");
      p.disc(cx, 28, 4, "#ffffff");
      p.disc(cx, 28, 2, INK);
      p.px(cx - 2, 26, "#cfe8ff");
      p.line(cx + 4, 32, cx + 6, 34, "#7a4a2a");
      p.line(cx + 5, 32, cx + 7, 34, "#7a4a2a");
    }
  },
  flame(p, t) {
    for (const [i, cx] of [16, 32].entries()) {
      const f = Math.round(Math.sin(t * 9 + i * 2) * 1.2);
      p.tri(cx - 5, 32, cx + 5, 32, cx + f, 22, "#e83b3b");
      p.tri(cx - 3, 32, cx + 3, 32, cx - f, 25, "#ff9a3c");
      p.disc(cx, 30, 1, "#ffe96b");
    }
  },
  bulb(p, t) {
    const glow = 0.25 + 0.2 * Math.sin(t * 4);
    for (const cx of [16, 32]) {
      p.g.globalAlpha = glow;
      p.disc(cx, 27, 7, "#fff3a0");
      p.g.globalAlpha = 1;
      p.disc(cx, 27, 4, "#ffe24a");
      p.rect(cx - 2, 31, 5, 3, "#9aa3b5");
      p.px(cx - 1, 32, "#6d7588");
      p.px(cx + 1, 32, "#6d7588");
      p.px(cx, 27, INK);
    }
  },
  shield(p) {
    p.rect(20, 34, 9, 5, "#3d7be0");
    p.tri(20, 39, 28, 39, 24, 44, "#3d7be0");
    p.rect(24, 35, 1, 6, "#a8c8ff");
    p.px(21, 35, "#ffffff");
  },
  engine(p, t) {
    p.rect(20, 35, 9, 6, "#8a8f99");
    p.rect(20, 35, 9, 1, "#b8bdc7");
    p.px(21, 37, "#5d626c");
    p.px(27, 37, "#5d626c");
    p.rect(21, 41, 2, 1, INK);
    p.rect(26, 41, 2, 1, INK);
    for (let k = 0; k < 2; k += 1) {
      const ph = (t * 1.4 + k * 0.5) % 1;
      p.g.globalAlpha = 1 - ph;
      p.disc(22 + k * 5 - ph * 4 * (k ? -1 : 1), 43 + ph * 6, 1 + Math.round(ph * 2), "#d0d4dc");
      p.g.globalAlpha = 1;
    }
  },
  heart(p) {
    const rows = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
    rows.forEach((row, j) => [...row].forEach((b, i) => b === "1" && p.px(21 + i, 35 + j, "#ff6fa8")));
    p.px(22, 36, "#ffd0e4");
  },
  rainbow(p) {
    const cols = ["#e83b3b", "#ffb13b", "#ffe24a", "#5cd36b", "#4aa8ff"];
    cols.forEach((c, k) => {
      const r = 9 - k;
      for (let a = 0; a <= 180; a += 3) {
        const t = (a * Math.PI) / 180;
        p.px(24 + Math.cos(t) * r, 44 + Math.sin(t) * r * 0.8, c);
      }
    });
    p.rect(17, 43, 15, 2, INK);
  },
  shark(p) {
    p.oval(24, 47, 9, 4, "#3a1020");
    for (let x = 16; x <= 30; x += 3) p.tri(x, 43, x + 2, 43, x + 1, 46, "#ffffff");
    for (let x = 17; x <= 29; x += 3) p.tri(x, 51, x + 2, 51, x + 1, 48, "#ffffff");
  },
  megaphone(p, t) {
    p.tri(19, 47, 30, 42, 30, 52, "#ff9a3c");
    p.rect(15, 45, 5, 4, "#d9701f");
    p.rect(29, 42, 1, 11, "#ffd0a0");
    const on = Math.floor(t * 3) % 2;
    if (on) {
      p.px(33, 44, "#ffffff"); p.px(34, 47, "#ffffff"); p.px(33, 50, "#ffffff");
    } else {
      p.px(35, 43, "#ffffff"); p.px(36, 47, "#ffffff"); p.px(35, 51, "#ffffff");
    }
  }
};

export function drawFragment(p, id, t = 0) {
  FRAG_DRAW[id]?.(p, t);
}

/** 整張臉：face = { top: id, brow: id, ... }。 */
export function drawFace(p, face, t = 0, { hintPart = null, glow = [] } = {}) {
  drawHead(p);
  const order = ["top", "brow", "eye", "nose", "mouth"];
  for (const part of order) {
    const id = face[part];
    if (id) {
      drawFragment(p, id, t);
      if (glow.includes(id)) {
        // 相同或被看重的碎片：閃爍的金色小星星
        const r = REGION[part];
        const on = Math.floor(t * 4) % 2 === 0;
        sparkle(p, r.x + 1, r.y + 1, on ? "#ffe24a" : "#ffffff", 1);
        sparkle(p, r.x + r.w - 2, r.y + r.h - 2, on ? "#ffffff" : "#ffe24a", 1);
      }
    }
  }
  if (hintPart) drawSlotHint(p, hintPart, t);
}

/** 臉的離屏畫布（每幀重畫，給 drawImage 放大用）。 */
export function faceCanvas() {
  const c = canvas(FACE_W, FACE_H);
  return { c, p: new Pen(c.getContext("2d")) };
}

/** 單一碎片的小圖（手機用）。 */
export function fragmentTile(id, t = 0, ghost = true) {
  const f = FRAGMENT[id];
  const r = REGION[f.part];
  const c = canvas(r.w, r.h);
  const p = new Pen(c.getContext("2d"));
  p.g.translate(-r.x, -r.y);
  if (ghost) drawHead(p, 0.25);
  drawFragment(p, id, t);
  return c;
}

// ───────── 舞台 ─────────

export const W = 384;
export const H = 216;

const stars = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % 120, s: (i * 7) % 5 }));

export function drawStage(p, t) {
  const bands = ["#1a0f2e", "#21123a", "#2a1646", "#331a52"];
  bands.forEach((c, i) => p.rect(0, i * 44, W, 44, c));
  p.rect(0, 176, W, 40, "#3a1d5c");
  for (const s of stars) {
    if (Math.floor(t * 2 + s.s) % 5 !== 0) p.px(s.x, s.y, s.s > 2 ? "#ffe9a8" : "#9a86d8");
  }
  // 桌子與桌巾
  p.rect(0, 172, W, 44, "#4a2416");
  p.rect(0, 172, W, 3, "#6b3a22");
  for (let x = 0; x < W; x += 8) p.tri(x, 175, x + 8, 175, x + 4, 181, "#8c1d2c");
  // 布幕
  drawCurtain(p, 0, false, t);
  drawCurtain(p, W - 34, true, t);
  p.rect(0, 0, W, 10, "#8c1d2c");
  for (let x = 0; x < W; x += 12) {
    p.tri(x, 10, x + 12, 10, x + 6, 16, "#8c1d2c");
    p.px(x + 6, 17, "#f2c230");
  }
  p.rect(0, 9, W, 1, "#f2c230");
}

function drawCurtain(p, x, right, t) {
  const sway = Math.sin(t * 0.8) * 1.5;
  for (let i = 0; i < 34; i += 1) {
    const shade = i % 6 < 3 ? "#a01f33" : "#7d1626";
    const bottom = 200 + Math.round(Math.sin(i * 0.7 + t) * 2);
    const xx = right ? x + i : x + i;
    p.rect(xx + Math.round(sway * (right ? -1 : 1) * (i / 34)), 0, 1, bottom, shade);
  }
  p.rect(right ? x : x + 30, 96, 4, 6, "#f2c230");
}

/** 媒婆（約 64×80）。opts.talk：是否在說話；opts.ballGlow：水晶球亮度 0~1。 */
export function drawMatchmaker(p, x, y, t, { talk = false, ballGlow = 0, wave = 0 } = {}) {
  const breath = Math.sin(t * 1.6) > 0 ? 0 : 1;
  const blink = (t % 4.2) < 0.14;
  const hy = y + breath;
  // 身體
  p.rect(x + 12, y + 48, 40, 34, "#c4233a");
  p.rect(x + 8, y + 56, 48, 26, "#c4233a");
  p.tri(x + 24, y + 48, x + 40, y + 48, x + 32, y + 60, "#f2c230");
  p.tri(x + 26, y + 48, x + 38, y + 48, x + 32, y + 57, "#f4c7a1");
  p.rect(x + 8, y + 56, 2, 26, "#9a1a2c");
  p.rect(x + 54, y + 56, 2, 26, "#9a1a2c");
  // 頭髮與髮髻
  p.disc(x + 32, hy + 8, 9, "#1b1420");
  p.oval(x + 32, hy + 27, 17, 15, "#1b1420");
  p.disc(x + 44, hy + 9, 4, "#e0303a");
  p.px(x + 44, hy + 9, "#ffe24a");
  p.line(x + 22, hy + 6, x + 30, hy + 2, "#f2c230");
  // 臉
  p.oval(x + 32, hy + 31, 13, 14, "#f2c4a0");
  p.rect(x + 19, hy + 17, 26, 5, "#1b1420");
  p.px(x + 19, hy + 22, "#1b1420");
  p.px(x + 44, hy + 22, "#1b1420");
  // 眉眼
  p.line(x + 24, hy + 25, x + 28, hy + 24, "#1b1420");
  p.line(x + 36, hy + 24, x + 40, hy + 25, "#1b1420");
  if (blink) {
    p.rect(x + 25, hy + 29, 4, 1, INK);
    p.rect(x + 36, hy + 29, 4, 1, INK);
  } else {
    p.rect(x + 25, hy + 28, 4, 2, INK);
    p.rect(x + 36, hy + 28, 4, 2, INK);
    p.px(x + 26, hy + 28, "#ffffff");
    p.px(x + 37, hy + 28, "#ffffff");
  }
  // 腮紅與痣
  p.g.globalAlpha = 0.55;
  p.disc(x + 23, hy + 35, 2, "#ff5a7a");
  p.disc(x + 41, hy + 35, 2, "#ff5a7a");
  p.g.globalAlpha = 1;
  p.rect(x + 39, hy + 38, 2, 2, "#3a1a1a");
  // 嘴
  const open = talk && Math.floor(t * 10) % 2 === 0;
  if (open) {
    p.oval(x + 32, hy + 40, 3, 2, "#7a1020");
    p.rect(x + 29, hy + 38, 7, 1, "#d42a3a");
  } else {
    p.rect(x + 29, hy + 39, 7, 2, "#d42a3a");
    p.px(x + 29, hy + 38, "#d42a3a");
    p.px(x + 35, hy + 38, "#d42a3a");
  }
  // 水晶球與雙手
  drawBall(p, x + 32, y + 72, t, ballGlow);
  const lift = Math.round(wave * 6);
  p.disc(x + 19, y + 71 - lift, 4, "#f2c4a0");
  p.disc(x + 45, y + 71, 4, "#f2c4a0");
}

export function drawBall(p, cx, cy, t, glow = 0) {
  if (glow > 0) {
    p.g.globalAlpha = 0.18 * glow;
    p.disc(cx, cy, 20, "#c9a8ff");
    p.g.globalAlpha = 0.28 * glow;
    p.disc(cx, cy, 15, "#e3d2ff");
    p.g.globalAlpha = 1;
  }
  p.rect(cx - 9, cy + 10, 18, 4, "#c99a14");
  p.rect(cx - 7, cy + 9, 14, 2, "#f2c230");
  p.disc(cx, cy, 11, "#4a2f9a");
  p.disc(cx, cy, 9, "#5d3fb8");
  for (let k = 0; k < 6; k += 1) {
    const a = t * (1.2 + glow * 3) + k * 1.05;
    const r = 3 + (k % 3) * 2;
    p.px(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, k % 2 ? "#c9a8ff" : "#ffffff");
  }
  p.px(cx - 5, cy - 6, "#ffffff");
  p.px(cx - 4, cy - 6, "#ffffff");
  p.px(cx - 5, cy - 5, "#ffffff");
}

/** 牌背（40×56）。 */
export function drawCardBack(p, x, y, t, lit = false) {
  p.rect(x, y, 40, 56, lit ? "#5a2f9a" : "#3a1d6e");
  p.frame(x, y, 40, 56, "#f2c230");
  p.frame(x + 2, y + 2, 36, 52, "#a07a20");
  const cx = x + 20, cy = y + 28;
  p.tri(cx, cy - 9, cx - 3, cy, cx + 3, cy, "#f2c230");
  p.tri(cx, cy + 9, cx - 3, cy, cx + 3, cy, "#f2c230");
  p.tri(cx - 9, cy, cx, cy - 3, cx, cy + 3, "#f2c230");
  p.tri(cx + 9, cy, cx, cy - 3, cx, cy + 3, "#f2c230");
  if (Math.floor(t * 3 + x) % 7 === 0) sparkle(p, x + 8, y + 10, "#ffffff", 1);
}

/** 牌面框（文字用 HTML 疊上去）。 */
export function drawCardFront(p, x, y, w, h, color) {
  p.rect(x, y, w, h, "#fff6e0");
  p.frame(x, y, w, h, "#a07a20");
  p.frame(x + 2, y + 2, w - 4, h - 4, color);
  p.rect(x + 3, y + 3, w - 6, 14, color);
}

/** 筊（約 34×16）。yes＝平面朝上（點頭），no＝圓面朝上。 */
export function drawBlock(p, cx, cy, yes, angle = 0) {
  const g = p.g;
  g.save();
  g.translate(Math.round(cx), Math.round(cy));
  g.rotate(angle);
  if (yes) {
    p.oval(0, 0, 16, 7, "#b8202e");
    p.oval(0, -1, 14, 5, "#f5ddb0");
    p.rect(-9, -2, 18, 1, "#e6c48a");
  } else {
    p.oval(0, 0, 16, 7, "#7d1420");
    p.oval(0, -1, 15, 6, "#c4233a");
    p.rect(-8, -4, 8, 1, "#ff7a8a");
  }
  g.restore();
}

/** 相親照框。 */
export function drawPhotoFrame(p, x, y, w, h, lit) {
  p.rect(x, y, w, h, lit ? "#5a3b2a" : "#3d281c");
  p.frame(x, y, w, h, lit ? "#ffe24a" : "#c99a14");
  p.rect(x + 3, y + 3, w - 6, h - 6, "#2a1646");
}

export { heart, sparkle };
