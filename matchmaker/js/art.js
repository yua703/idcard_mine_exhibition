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
// 整個電視畫面只有 256×144 個像素，放大到電視上，每一格都是大方塊。
export const W = 256;
export const H = 144;

// 配色（暗色、低飽和，參考暗森林像素風）
export const PAL = {
  bg: "#15111a", bg2: "#1c1622", panel: "#110d14",
  gold: "#c9a24a", goldD: "#7d6226",
  red: "#9e2a2b", redD: "#651a1d", redL: "#c2463b",
  skin: "#e6c3b0", skinD: "#b88f86", skinS: "#8f6a68",
  nail: "#121016", nailL: "#3a3444",
  wax: "#efe6cf", waxD: "#c9bd9e",
  brass: "#a8823a", brassD: "#5e4620",
  hair: "#a3322b", hairL: "#d0553c"
};

const motes = Array.from({ length: 18 }, (_, i) => ({ x: (i * 53) % W, y: (i * 37) % H, k: i }));

/** 左邊互動區的背景：深色、飄著幾顆螢火。 */
export function drawBackdrop(p, x, w, t) {
  p.rect(x, 0, w, H, PAL.bg);
  p.g.globalAlpha = 0.5;
  p.oval(x + w / 2, H / 2 + 6, w / 2 - 6, H / 2 - 10, PAL.bg2);
  p.g.globalAlpha = 1;
  for (const m of motes) {
    const mx = x + ((m.x + Math.sin(t * 0.3 + m.k) * 6) % w + w) % w;
    const my = (m.y - t * (2 + (m.k % 3)) + H * 10) % H;
    if ((Math.floor(t * 1.5 + m.k) % 4) !== 0) p.px(mx, my, m.k % 3 ? "#5f7a4a" : "#b9c96a");
  }
}

/** 右邊空白的預留區（還沒想好要放什麼）。 */
export function drawEmpty(p, x, w) {
  p.rect(x, 0, w, H, PAL.panel);
}

function thick(p, x0, y0, x1, y1, r, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i += 1) {
    const u = i / n;
    p.disc(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, r, c);
  }
}

function finger(p, x0, y0, x1, y1, ring) {
  thick(p, x0, y0, x1, y1, 1, PAL.skin);
  p.line(x0, y0 + 1, x1, y1 + 1, PAL.skinD);
  // 長長的黑指甲
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  thick(p, x1, y1, x1 + ux * 3, y1 + uy * 3, 1, PAL.nail);
  p.px(x1 + ux * 4, y1 + uy * 4, PAL.nail);
  p.px(x1 + ux * 1, y1 + uy * 1 - 1, PAL.nailL);
  if (ring) {
    const rx = x0 + dx * 0.45, ry = y0 + dy * 0.45;
    p.rect(rx - 1, ry - 1, 3, 3, ring === "gem" ? "#9aa0ad" : PAL.brass);
    if (ring === "gem") p.px(rx, ry, "#8a2c7a");
  }
}

function candle(p, x, y, h, t, k) {
  // 燭台
  p.rect(x - 4, y + h, 9, 2, PAL.brass);
  p.rect(x - 1, y + h + 2, 3, 10, PAL.brassD);
  p.rect(x - 5, y + h + 12, 11, 3, PAL.brass);
  p.rect(x - 6, y + h + 15, 13, 2, PAL.brassD);
  // 蠟燭與蠟滴
  p.rect(x - 2, y, 5, h, PAL.wax);
  p.rect(x + 2, y, 1, h, PAL.waxD);
  p.rect(x - 2, y + 2, 1, 4 + k, PAL.waxD);
  p.px(x + 1, y + 5, PAL.waxD);
  // 火焰
  const f = Math.round(Math.sin(t * 9 + k) * 0.8);
  p.g.globalAlpha = 0.18;
  p.disc(x, y - 4, 6, "#ffb347");
  p.g.globalAlpha = 1;
  p.tri(x - 1 + f, y - 1, x + 2 + f, y - 1, x + f + 0.5, y - 7, "#ffcf6b");
  p.px(x + f, y - 2, "#fff4cf");
  p.px(x, y - 1, "#3a2a20");
}

/**
 * 媒婆的攤位（不露臉）：燭光、紅桌巾、水晶球，和戴著戒指的雙手。
 * ox：左邊界；w：寬度（約 96）；glow：水晶球亮度 0~1；spell：手指施法的幅度。
 */
export const BOOTH = { ballY: 64, tableY: 88 };

export function drawBooth(p, ox, w, t, { glow = 0.5, spell = 0 } = {}) {
  const cx = ox + w / 2;
  const { ballY, tableY } = BOOTH;
  p.rect(ox, 0, w, H, "#120c10");
  // 背後的光暈
  p.g.globalAlpha = 0.25 + glow * 0.2;
  p.disc(cx, ballY - 8, 34, "#3a1818");
  p.g.globalAlpha = 1;
  // 上方垂下的紅髮（媒婆低著頭，看不到臉）
  for (let k = 0; k < 5; k += 1) {
    const hx = cx - 14 + k * 7;
    for (let y = 0; y < 14 + (k % 2) * 6; y += 1) {
      const x = hx + Math.round(Math.sin(y * 0.35 + t * 1.2 + k) * 2);
      p.px(x, y, k % 2 ? PAL.hair : PAL.hairL);
      p.px(x + 1, y, PAL.hair);
    }
  }
  // 紅桌巾
  p.rect(ox, tableY, w, H - tableY, PAL.red);
  for (let x = ox; x < ox + w; x += 6) {
    p.rect(x, tableY, 1, H - tableY, PAL.redD);
    p.px(x + 3, tableY + 1 + ((x * 7) % 5), PAL.redL);
  }
  p.rect(ox, tableY - 1, w, 1, PAL.redL);
  // 蠟燭（底座踩在桌上）
  candle(p, ox + 11, tableY - 40, 23, t, 0);
  candle(p, ox + w - 12, tableY - 36, 19, t, 2);
  // 水晶球座
  p.rect(cx - 13, ballY + 18, 27, 6, "#1d1a20");
  p.rect(cx - 13, ballY + 18, 27, 1, PAL.brass);
  p.rect(cx - 15, ballY + 24, 31, 2, PAL.brassD);
  drawBall(p, cx, ballY, t, glow);
  // 上面那隻手：從左上伸過來，手指往下罩住球
  const s = Math.sin(t * 2.2) * (0.6 + spell * 1.4);
  const uy = ballY - 34;
  p.rect(ox, uy - 8, 16, 14, "#2a1a1e");
  p.rect(ox, uy - 8, 16, 2, PAL.red);
  p.oval(ox + 22, uy + 10, 9, 6, PAL.skin);
  p.oval(ox + 22, uy + 12, 8, 3, PAL.skinD);
  finger(p, ox + 26, uy + 12, ox + 31 + s, uy + 24, "gem");
  finger(p, ox + 29, uy + 10, ox + 37 + s, uy + 20, null);
  finger(p, ox + 30, uy + 7, ox + 41 + s, uy + 15, null);
  finger(p, ox + 20, uy + 14, ox + 23, uy + 25 + s, "band");
  // 下面那隻手：從右邊伸過來，手指往左搭在球前
  const ly = ballY - 4;
  p.rect(ox + w - 14, ly - 4, 14, 14, "#2a1a1e");
  p.rect(ox + w - 14, ly - 4, 2, 14, PAL.red);
  p.oval(ox + w - 22, ly + 6, 9, 6, PAL.skin);
  p.oval(ox + w - 22, ly + 8, 8, 3, PAL.skinD);
  finger(p, ox + w - 28, ly + 3, ox + w - 41 - s, ly - 2, "gem");
  finger(p, ox + w - 29, ly + 6, ox + w - 44 - s, ly + 5, "band");
  finger(p, ox + w - 28, ly + 9, ox + w - 42 - s, ly + 12, null);
  finger(p, ox + w - 24, ly + 11, ox + w - 34, ly + 17 - s, null);
}

export function drawBall(p, cx, cy, t, glow = 0) {
  p.g.globalAlpha = 0.1 + 0.2 * glow;
  p.disc(cx, cy, 24, "#ff9b6b");
  p.g.globalAlpha = 1;
  p.disc(cx, cy, 18, "#b4504a");
  p.disc(cx, cy, 16, "#d8735a");
  p.disc(cx + 1, cy + 2, 11, "#f0a070");
  p.disc(cx + 1, cy + 3, 6, "#ffd29a");
  // 球裡的火焰漩渦
  for (let k = 0; k < 14; k += 1) {
    const a = t * (0.8 + glow * 2.5) + k * 0.9;
    const r = 3 + (k % 5) * 2.4;
    p.px(cx + Math.cos(a) * r, cy + 2 + Math.sin(a) * r * 0.75, k % 3 ? "#fff0d0" : "#ffe08a");
  }
  // 反光
  p.rect(cx - 10, cy - 11, 4, 2, "#ffffffaa");
  p.rect(cx - 11, cy - 9, 2, 3, "#ffffff88");
  p.ring(cx, cy, 17, "#f6c4a0");
}

/** 布幕：open 0＝全關、1＝全開（往兩邊收）。 */
export function drawCurtain(p, ox, w, open, t) {
  if (open >= 1) return;
  const half = w / 2;
  const cover = Math.round(half * (1 - open));
  const fold = (x0, width, dir) => {
    for (let i = 0; i < width; i += 1) {
      const k = Math.floor((i + (dir > 0 ? 0 : 1) * 3) / 3) % 3;
      const col = [PAL.red, "#86222a", PAL.redD].at(k);
      const sway = Math.round(Math.sin(t * 1.5 + i * 0.4) * (1 - open));
      p.rect(x0 + i, 0, 1, H - 4 + sway, col);
    }
  };
  fold(ox, cover, 1);
  fold(ox + w - cover, cover, -1);
  p.rect(ox, 0, w, 6, PAL.redD);
  for (let x = ox; x < ox + w; x += 6) p.tri(x, 6, x + 6, 6, x + 3, 9, PAL.redD);
  p.rect(ox, 5, w, 1, PAL.gold);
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
