/**
 * 暫時的像素美術（全部用程式畫）。之後換成手繪圖時，只要改這個檔案：
 * 把對應的 draw 函式改成 drawImage(你的 PNG) 就好。
 */
import { canvas, Pen, heart, sparkle } from "./pixel.js";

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

/** only：只畫其中幾層（匯出圖檔用），例如 ["ball"]。不給就全部畫。 */
export const BOOTH_LAYERS = ["bg", "table", "candleL", "candleR", "stand", "ball", "handUp", "handDown"];

export function drawBooth(p, ox, w, t, { glow = 0.5, spell = 0, only = null } = {}) {
  const on = (k) => !only || only.includes(k);
  const cx = ox + w / 2;
  const { ballY, tableY } = BOOTH;
  if (on("bg")) {
    p.rect(ox, 0, w, H, "#120c10");
    // 背後的光暈
    p.g.globalAlpha = 0.25 + glow * 0.2;
    p.disc(cx, ballY - 8, 34, "#3a1818");
    p.g.globalAlpha = 1;
  }
  if (on("table")) {
    // 紅桌巾
    p.rect(ox, tableY, w, H - tableY, PAL.red);
    for (let x = ox; x < ox + w; x += 6) {
      p.rect(x, tableY, 1, H - tableY, PAL.redD);
      p.px(x + 3, tableY + 1 + ((x * 7) % 5), PAL.redL);
    }
    p.rect(ox, tableY - 1, w, 1, PAL.redL);
  }
  // 蠟燭（底座踩在桌上）
  if (on("candleL")) candle(p, ox + 11, tableY - 40, 23, t, 0);
  if (on("candleR")) candle(p, ox + w - 12, tableY - 36, 19, t, 2);
  if (on("stand")) {
    // 水晶球座
    p.rect(cx - 13, ballY + 18, 27, 6, "#1d1a20");
    p.rect(cx - 13, ballY + 18, 27, 1, PAL.brass);
    p.rect(cx - 15, ballY + 24, 31, 2, PAL.brassD);
  }
  if (on("ball")) drawBall(p, cx, ballY, t, glow);
  const s = Math.sin(t * 2.2) * (0.6 + spell * 1.4);
  if (on("handUp")) {
    // 上面那隻手：從左上伸過來，手指往下罩住球
    const uy = ballY - 34;
    p.rect(ox, uy - 8, 16, 14, "#2a1a1e");
    p.rect(ox, uy - 8, 16, 2, PAL.red);
    p.oval(ox + 22, uy + 10, 9, 6, PAL.skin);
    p.oval(ox + 22, uy + 12, 8, 3, PAL.skinD);
    finger(p, ox + 26, uy + 12, ox + 31 + s, uy + 24, "gem");
    finger(p, ox + 29, uy + 10, ox + 37 + s, uy + 20, null);
    finger(p, ox + 30, uy + 7, ox + 41 + s, uy + 15, null);
    finger(p, ox + 20, uy + 14, ox + 23, uy + 25 + s, "band");
  }
  if (on("handDown")) {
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

/** 擲筊結果的兩片筊面：聖筊＝一正一反、笑筊＝兩正、陰筊＝兩反（true＝正面／平面朝上）。 */
export function blockFaces(res) {
  if (res.holy) return [true, false];
  if (res.mine || res.theirs) return [true, true];
  return [false, false];
}

/** 筊（約 34×16）。yes＝正面（平面朝上），no＝反面（圓面朝上）。 */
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

// ───────── 彩繪玻璃鏡子 ─────────
// 左邊拼面相時的鏡子：拱形窗框，裡面是一片片的玻璃，鏡中人的右手綁著紅線。
export const MIRROR = { cx: 80, top: 4, bottom: 140, half: 54, face: { x: 56, y: 24 }, wrist: { x: 121, y: 104 } };

function inArch(x, y) {
  const { cx, top, bottom, half } = MIRROR;
  if (y > bottom || x < cx - half || x > cx + half) return false;
  const ay = top + half; // 拱頂圓心
  if (y >= ay) return true;
  return (x - cx) ** 2 + (y - ay) ** 2 <= half * half;
}

// 鏡中人的身體（肩膀、長袍、往右下伸的右手臂）
function inBody(x, y) {
  const { cx } = MIRROR;
  if (y >= 80) {
    const w = 18 + (y - 80) * 0.75;
    if (Math.abs(x - cx) <= w) return true;
  }
  // 右手臂：從右肩往右下
  const ax = cx + 20, ay = 84, bx = MIRROR.wrist.x - 2, by = MIRROR.wrist.y - 2;
  const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(x - (ax + (bx - ax) * u), y - (ay + (by - ay) * u)) < 6;
}

let mirrorCache = null;
/** 用 Voronoi 切出一片片玻璃，只算一次。 */
function mirrorLayer() {
  if (mirrorCache) return mirrorCache;
  const c = canvas(W, H);
  const p = new Pen(c.getContext("2d"));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = Array.from({ length: 34 }, () => ({ x: MIRROR.cx - 54 + rnd() * 108, y: MIRROR.top + rnd() * 136, k: Math.floor(rnd() * 5) }));
  const bodyPts = Array.from({ length: 12 }, () => ({ x: MIRROR.cx - 50 + rnd() * 100, y: 78 + rnd() * 62, k: Math.floor(rnd() * 4) }));
  const glass = ["#2e2a6a", "#3b2f86", "#4a3aa0", "#5a48b8", "#6c5ac8"];
  const robe = ["#5e1a26", "#7a2030", "#932838", "#4a1420"];
  const near = (list, x, y) => {
    let a = Infinity, b = Infinity, best = null;
    for (const q of list) {
      const d = Math.hypot(q.x - x, (q.y - y) * 0.8);
      if (d < a) { b = a; a = d; best = q; } else if (d < b) b = d;
    }
    return { best, edge: b - a < 1.1 };
  };
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!inArch(x, y)) continue;
      const body = inBody(x, y);
      const { best, edge } = near(body ? bodyPts : pts, x, y);
      let col = body ? robe.at(best.k) : glass.at(best.k);
      // 頭後面的光環（像窗上的月亮）
      const hd = Math.hypot(x - MIRROR.cx, y - 52);
      if (!body && hd < 36 && hd > 31) col = "#c58ae0";
      else if (!body && hd <= 31) col = ["#7a64d0", "#8a72dc", "#6a58c8"].at(best.k % 3);
      if (!body && y < 60 && x > MIRROR.cx + 8 && x < MIRROR.cx + 30) col = "#8f6ad8"; // 一道斜光
      p.px(x, y, edge ? "#120e24" : col);
    }
  }
  // 鏡子輪廓與青色窗框
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (inArch(x, y)) continue;
      let d = 9;
      for (let k = 1; k <= 4 && d === 9; k += 1) {
        if (inArch(x + k, y) || inArch(x - k, y) || inArch(x, y + k) || inArch(x, y - k)) d = k;
      }
      if (d <= 4) p.px(x, y, d === 1 ? "#120e24" : d <= 3 ? (d === 2 ? "#3fb6c9" : "#2a7d95") : "#120e24");
    }
  }
  mirrorCache = c;
  return c;
}

export function drawMirror(p, t) {
  p.g.drawImage(mirrorLayer(), 0, 0);
  // 玻璃的反光閃一下
  const sx = Math.round(((t * 18) % 160) - 30);
  p.g.globalAlpha = 0.12;
  for (let y = 0; y < 140; y += 1) if (inArch(sx + y * 0.4, y)) p.px(sx + y * 0.4, y, "#ffffff");
  p.g.globalAlpha = 1;
}

/** 鏡中人的右手和綁在手腕上的紅線結。 */
export function drawMirrorHand(p, t) {
  const { x, y } = MIRROR.wrist;
  p.disc(x + 2, y + 4, 4, "#120e24");
  p.disc(x + 2, y + 4, 3, SKIN);
  p.px(x + 4, y + 7, SKIN_D);
  p.rect(x - 2, y - 1, 6, 3, "#e8293f");
  p.px(x + 4, y, "#ff5a6a");
  p.px(x - 2, y + 2, "#9e1a2b");
}

/** 疊在臉上的玻璃接縫，讓臉也像鑲在彩繪玻璃裡。 */
export function drawFaceLeading(p, ox, oy) {
  p.g.globalAlpha = 0.22;
  p.line(ox + 6, oy + 20, ox + 22, oy + 36, "#120e24");
  p.line(ox + 22, oy + 36, ox + 42, oy + 28, "#120e24");
  p.line(ox + 22, oy + 36, ox + 18, oy + 54, "#120e24");
  p.line(ox + 30, oy + 12, ox + 34, oy + 30, "#120e24");
  p.g.globalAlpha = 1;
}

// ───────── 剪紅線（全螢幕特寫） ─────────
const ROPE_Y = 70, ROPE_R = 9;

export function rope(p, x0, x1, phase) {
  for (let x = Math.round(x0); x <= Math.round(x1); x += 1) {
    for (let dy = -ROPE_R; dy <= ROPE_R; dy += 1) {
      const y = ROPE_Y + dy + Math.round(Math.sin(x * 0.05 + phase) * 1.5);
      const edge = Math.abs(dy) === ROPE_R;
      const twist = (((x * 1.0 + dy * 1.3 + phase * 6) % 9) + 9) % 9;
      let c = twist < 1.2 ? "#5a0b18" : twist < 4 ? "#e8293f" : "#c81e34";
      if (dy < -ROPE_R + 3 && twist >= 1.2) c = "#ff5a6a";
      if (dy > ROPE_R - 3 && twist >= 1.2) c = "#9e1a2b";
      p.px(x, y, edge ? "#2a0710" : c);
    }
  }
}

/** 斷口：散開的纖維，末端像伸出去的手。dir：-1 往左的那段、1 往右的那段。 */
export function frayed(p, x, dir, reach, t) {
  for (let k = 0; k < 5; k += 1) {
    const oy = (k - 2) * 4;
    const len = 8 + reach * (10 + (k % 3) * 5);
    const wav = Math.sin(t * 5 + k * 1.7) * 2;
    const ex = x + dir * len, ey = ROPE_Y + oy * (1 + reach * 0.8) + wav;
    thick(p, x, ROPE_Y + oy * 0.7, ex, ey, 1, k % 2 ? "#e8293f" : "#c81e34");
    // 末端是一隻往對面伸的小手：掌心＋四根手指
    p.disc(ex + dir * 2, ey, 3, "#e8293f");
    p.px(ex + dir * 1, ey - 1, "#ff5a6a");
    for (let f = 0; f < 4; f += 1) {
      const fy = ey - 3 + f * 2;
      p.line(ex + dir * 4, fy, ex + dir * (7 + (f === 1 || f === 2 ? 2 : 0)), fy + (f - 1.5) * 0.8, "#ff5a6a");
    }
    p.line(ex + dir * 1, ey + 3, ex + dir * 3, ey + 6, "#ff5a6a"); // 大拇指
  }
}

export function scissors(p, x, y, open) {
  const g = p.g;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(-0.42); // 刀尖朝左下，握把在右上，像參考圖的角度
  const blade = (a, light) => {
    g.save();
    g.rotate(a);
    p.tri(4, -6, 4, 6, -82, 0, "#5d6474");
    p.tri(3, -5, 3, 5, -80, 0, light ? "#c9cfd9" : "#a2aab8");
    p.tri(3, -5, -80, 0, -30, -4, light ? "#f2f4f8" : "#d5dae2");
    p.line(-6, 1, -76, 0, "#7c8394");
    g.restore();
  };
  blade(-open, false);
  blade(open, true);
  const handle = (a) => {
    g.save();
    g.rotate(a);
    p.rect(2, -4, 20, 8, "#8d95a4");
    p.rect(2, -4, 20, 3, "#d5dae2");
    p.disc(34, 0, 14, "#5d6474");
    p.disc(34, 0, 12, "#c9cfd9");
    p.disc(33, -2, 10, "#e9edf3");
    p.disc(34, 0, 8, "#0b1430");
    g.restore();
  };
  handle(-0.5 - open * 0.7);
  handle(0.5 + open * 0.7);
  p.disc(0, 0, 4, "#5d6474");
  p.disc(0, 0, 2, "#e9edf3");
  g.restore();
}

/** el：動畫開始後經過的秒數（全長約 3.4 秒）。 */
export function drawCutScene(p, el, t, { bg = true } = {}) {
  if (bg) {
    p.rect(0, 0, W, H, "#0b1430");
    p.frame(8, 8, W - 16, H - 16, "#c81e34");
  }
  const cutX = 128;
  const snap = 1.4;
  if (el < snap) {
    rope(p, 0, W, t);
    // 剪刀從右上飛進來，張開後剪下
    const u = Math.min(1, el / 1.0);
    const e = 1 - (1 - u) ** 3;
    const sx = cutX + 18 + (1 - e) * 140, sy = ROPE_Y - 6 - (1 - e) * 70;
    const open = el < 1.0 ? 0.3 : 0.3 * (1 - (el - 1.0) / 0.4);
    scissors(p, sx, sy, Math.max(0, open));
  } else {
    const k = Math.min(1, (el - snap) / 1.2);
    const e = 1 - (1 - k) ** 3;
    const gap = 4 + e * 40;
    rope(p, 0, cutX - gap, t);
    rope(p, cutX + gap, W, t + 1);
    frayed(p, cutX - gap, 1, e, t);
    frayed(p, cutX + gap, -1, e, t);
    if (bg && el < snap + 0.25) {
      p.g.globalAlpha = 1 - (el - snap) / 0.25;
      p.rect(0, 0, W, H, "#ffffff");
      p.g.globalAlpha = 1;
    }
    const sx = cutX + 18 + e * 30, sy = ROPE_Y - 6 - e * 50;
    p.g.globalAlpha = Math.max(0, 1 - e * 1.4);
    scissors(p, sx, sy, 0);
    p.g.globalAlpha = 1;
  }
  if (bg && el > 3.0) {
    p.g.globalAlpha = Math.min(1, (el - 3.0) / 0.4);
    p.rect(0, 0, W, H, "#110d14");
    p.g.globalAlpha = 1;
  }
}

/** 卦的三條線（由上到下，1 實線、0 斷線）。 */
export function drawTrigram(p, cx, y, lines, color = "#2a1646") {
  lines.forEach((on, k) => {
    const yy = y + k * 6;
    if (on) p.rect(cx - 16, yy, 32, 3, color);
    else {
      p.rect(cx - 16, yy, 13, 3, color);
      p.rect(cx + 3, yy, 13, 3, color);
    }
  });
}

/**
 * 雷諾曼牌的牌面圖（中心在 cx, cy，大約 26×22）。
 * icon：stars 星星、book 書、rider 騎士、dog 狗、ship 船、anchor 錨
 */
export function drawLenormand(p, cx, cy, icon, ink = "#2a1646", gold = "#c9952a") {
  cx = Math.round(cx);
  cy = Math.round(cy);
  const r = (x, y, w, h, c = ink) => p.rect(cx + x, cy + y, w, h, c);
  switch (icon) {
    case "stars": {
      // 一顆大的八角星＋兩顆小星
      for (let i = -8; i <= 8; i += 1) {
        r(i, -Math.round(Math.abs(i) * 0), 1, 1, ink);
      }
      r(-9, 0, 19, 1);
      r(0, -9, 1, 19);
      for (let i = -5; i <= 5; i += 1) {
        r(i, i, 1, 1);
        r(i, -i, 1, 1);
      }
      p.disc(cx, cy, 3, ink);
      p.disc(cx, cy, 1, gold);
      for (const [x, y] of [[-10, -8], [9, 7]]) {
        r(x - 2, y, 5, 1, gold);
        r(x, y - 2, 1, 5, gold);
      }
      break;
    }
    case "book": {
      // 打開的書
      for (let i = 0; i < 11; i += 1) {
        const dy = Math.round(i * 0.25);
        r(-11 + i, -6 + dy, 1, 14 - dy, i === 0 ? ink : "#efe6cf");
        r(-11 + i, -6 + dy, 1, 1);
        r(-11 + i, 8, 1, 1);
        r(1 + i, -6 + Math.round((10 - i) * 0.25), 1, 14 - Math.round((10 - i) * 0.25), i === 10 ? ink : "#efe6cf");
        r(1 + i, -6 + Math.round((10 - i) * 0.25), 1, 1);
        r(1 + i, 8, 1, 1);
      }
      r(0, -4, 1, 13);
      for (let k = 0; k < 4; k += 1) {
        r(-8, -2 + k * 3, 6, 1, "#9a8a7a");
        r(3, -2 + k * 3, 6, 1, "#9a8a7a");
      }
      r(-1, 9, 3, 3, gold);
      break;
    }
    case "rider": {
      // 馬（側面）＋騎士
      r(-8, -1, 14, 6); // 馬身
      r(5, -5, 3, 6); // 脖子
      r(6, -7, 5, 3); // 頭
      r(10, -6, 2, 2);
      r(6, -9, 1, 2); // 耳朵
      r(-10, -1, 2, 1);
      r(-11, 0, 2, 4); // 尾巴
      for (const x of [-7, -4, 2, 5]) r(x, 5, 1, 5); // 腳
      r(-3, -7, 3, 6, "#8c1d2c"); // 騎士
      r(-2, -10, 2, 3, "#8c1d2c");
      r(-4, -1, 2, 3, "#8c1d2c");
      r(-1, -12, 1, 2, gold);
      break;
    }
    case "dog": {
      // 坐著的狗，側面
      r(-4, -2, 8, 10); // 身體
      r(2, -8, 6, 6); // 頭
      r(7, -6, 3, 3); // 鼻子
      r(2, -10, 2, 3); // 耳朵
      r(-6, 4, 3, 4);
      r(-8, 2, 2, 3); // 尾巴
      r(-4, 8, 3, 2);
      r(2, 8, 3, 2); // 腳
      r(5, -7, 1, 1, gold); // 眼睛
      r(2, -2, 5, 1, "#8c1d2c"); // 項圈
      r(4, -1, 1, 2, gold);
      break;
    }
    case "ship": {
      // 帆船＋浪
      r(0, -11, 1, 15); // 桅杆
      for (let i = 0; i < 10; i += 1) r(1, -10 + i, Math.round(i * 0.8) + 1, 1, "#efe6cf");
      for (let i = 0; i < 10; i += 1) r(1, -10 + i, 1, 1);
      r(1, -1, 9, 1);
      for (let i = 0; i < 7; i += 1) r(-1 - Math.round(i * 0.7), -8 + i, Math.round(i * 0.7) + 1, 1, "#efe6cf");
      r(-10, 4, 21, 2);
      r(-8, 6, 17, 2);
      r(-1, -12, 3, 1, "#8c1d2c");
      for (let x = -12; x <= 12; x += 4) {
        r(x, 10, 3, 1, "#3a6a9a");
        r(x + 1, 9, 1, 1, "#3a6a9a");
      }
      break;
    }
    case "anchor": {
      p.ring(cx, cy - 9, 2, ink);
      r(0, -7, 1, 17); // 柄
      r(-5, -5, 11, 2); // 橫桿
      for (let i = 0; i < 7; i += 1) {
        r(-7 + Math.round(i * 0.6), 4 + Math.round(Math.sqrt(i) * 2.2), 2, 1);
        r(6 - Math.round(i * 0.6), 4 + Math.round(Math.sqrt(i) * 2.2), 2, 1);
      }
      r(-8, 2, 2, 3);
      r(7, 2, 2, 3);
      r(-1, 10, 3, 1);
      r(-6, -5, 1, 2, gold);
      r(6, -5, 1, 2, gold);
      break;
    }
  }
}

/** 候選人的剪影：三位長得一模一樣，看不出是誰。 */
export function drawSilhouette(p, x, y, t = 0, { mark = true } = {}) {
  const cx = x + 18;
  p.g.save();
  p.g.beginPath();
  p.g.rect(x, y, 36, 38);
  p.g.clip();
  p.oval(cx, y + 38, 16, 11, "#4a3a7a");
  p.oval(cx, y + 14, 9, 11, "#4a3a7a");
  p.oval(cx, y + 38, 15, 10, "#120e24");
  p.oval(cx, y + 14, 8, 10, "#120e24");
  p.g.restore();
  if (!mark) return;
  // 一個問號
  const on = Math.floor(t * 2) % 2 === 0;
  const q = ["0110", "1001", "0010", "0100", "0000", "0100"];
  q.forEach((row, j) => [...row].forEach((b, i) => b === "1" && p.px(cx - 2 + i, y + 10 + j, on ? "#c58ae0" : "#8a72dc")));
}

// ───────── 媒婆攤位（手繪版） ─────────
// images/booth/ 裡是從手繪圖拆出來的圖層：
//   noball：底圖（拿掉手和水晶球）　ball：水晶球　hand_l / hand_r：兩隻手
//   *_glow：發光版（偶爾閃一下）
const BOOTH_FILES = ["noball", "noball_glow", "ball", "ball_glow", "hand_l", "hand_l_glow", "hand_r", "hand_r_glow"];
const BIMG = {};
let boothLoaded = 0;
if (typeof Image !== "undefined") {
  for (const k of BOOTH_FILES) {
    const im = new Image();
    im.onload = () => (boothLoaded += 1);
    im.src = `images/booth/${k}.png`;
    BIMG[k] = im;
  }
}
export const boothReady = () => boothLoaded === BOOTH_FILES.length;
export const boothImg = (k) => BIMG[k];
const BALL_C = { x: 48.5, y: 76 };
const FLAMES = [{ x: 12, y: 85 }, { x: 85, y: 89 }];

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

/** 飄在手中的牌（16×22）。 */
function floatingCard(p, cx, cy, s, t) {
  const w = Math.round(16 * s), h = Math.round(22 * s);
  if (w < 2) return;
  const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  p.rect(x, y, w, h, "#3a1d6e");
  p.frame(x, y, w, h, "#f2c230");
  if (w > 8) {
    p.frame(x + 2, y + 2, w - 4, h - 4, "#a07a20");
    const mx = x + Math.floor(w / 2), my = y + Math.floor(h / 2);
    p.ring(mx, my, 3, "#f2c230");
    p.px(mx, my, Math.floor(t * 3) % 2 ? "#ffffff" : "#ffe9a8");
  }
}

// ───────── 水晶球發光（一段約 4 秒的效果） ─────────
// 0～0.5 秒亮起來 → 停一下 → 慢慢退掉；同時煙從球頂往上飄、細碎的閃光一閃一閃。
export const FLARE_LEN = 4.8;
export function flareLight(a) {
  // 分段亮暗（不做平滑漸變）：暗 → 1/3 → 2/3 → 全亮 → 2/3 → 1/3 → 暗
  if (a < 0 || a > FLARE_LEN) return 0;
  let v = 0;
  if (a < 0.45) v = a / 0.45;
  else if (a < 1.4) v = 1;
  else if (a < 2.4) v = 1 - (a - 1.4) / 1.0;
  return Math.round(v * 3) / 3;
}
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/**
 * 煙：一條煙從水晶球頂端冒出來。剛冒出來很細，越往上越粗、彎得越大（S 形），
 * 上面散開成一片；最後碎成大小不一的碎片，一塊一塊不見（不用透明度）。
 * 顏色照手繪圖：紫色邊、米白色芯。
 */
const SMOKE = { from: 0.25, to: 1.9, rise: 18, life: 2.0, emit: 1 / 40 };
const SMOKE_EDGE = "#c546de", SMOKE_HI = "#ff5cff", SMOKE_CORE = "#f2dcb6", SMOKE_MID = "#f0b8e0";
const phash = (x, y, k) => hash(x * 12.9898 + y * 78.233 + k * 37.719);

export function drawWisps(p, ox, a) {
  const pts = [];
  for (let te = SMOKE.from; te <= Math.min(a, SMOKE.to); te += SMOKE.emit) {
    const age = a - te;
    if (age > SMOKE.life) continue;
    const h = age * SMOKE.rise;
    const amp = 0.5 + h * 0.42; // 越高彎得越大
    const x = ox + BALL_C.x + 2 + Math.sin(te * 4.2 + 1.1 + age * 0.9) * amp;
    const y = BALL_C.y - 20 - h;
    const w = 0.2 + h * 0.055 + Math.max(0, Math.sin(te * 5.3)) * h * 0.035; // 越高越粗，偶爾鼓起來
    pts.push({ x, y, w, d: age / SMOKE.life, cx: ox + BALL_C.x + 2 });
  }
  // 兩次蓋章：先畫紫色外框，再畫米白色的芯；每一格都檢查要不要散掉
  for (const pass of [0, 1]) {
    for (const q of pts) {
      const R = q.w + (pass ? 0 : 1);
      const r0 = Math.ceil(R);
      for (let dy = -r0; dy <= r0; dy += 1) {
        for (let dx = -r0; dx <= r0; dx += 1) {
          const rr = Math.hypot(dx, dy);
          if (rr > R + 0.3) continue;
          let X = Math.round(q.x + dx), Y = Math.round(q.y + dy);
          // 散掉（參考真的煙）：擺到左邊、或飄得夠高就開始被撕開；外側先裂，
          // 碎成大小差很多的碎片（1、2、4、6 格），碎片往外飄、越縮越小，最後不見
          const left = Math.max(0, Math.min(1, (q.cx - q.x - 3) / 6));
          const start = 0.72 - 0.25 * left;
          if (q.d > start + 0.12) continue; // 碎掉的時間很短，碎完就直接不見
          if (q.d > start) {
            const loss = (q.d - start) / 0.12;
            const r = phash(Math.floor(X / 6), Math.floor(Y / 6), 9);
            const cs = r < 0.3 ? 1 : r < 0.55 ? 2 : r < 0.8 ? 4 : 6;
            const cx = Math.floor(X / cs), cy = Math.floor(Y / cs);
            const edge = rr / (R + 0.5);
            if (phash(cx, cy, cs) < loss * (0.5 + 0.7 * edge)) continue;
            const keep = Math.max(1, Math.ceil(cs * (1 - loss * 0.75))); // 碎片越縮越小
            if (X - cx * cs >= keep || Y - cy * cs >= keep) continue;
            const out = dx === 0 ? (phash(cx, cy, 5) < 0.5 ? -1 : 1) : Math.sign(dx);
            X += Math.round(out * loss * (2 + phash(cx, cy, 21) * 7));
            Y -= Math.round(phash(cx, cy, 33) * loss * 4);
          }
          let col;
          if (pass === 0) col = phash(X, Y, 3) > 0.93 ? SMOKE_HI : SMOKE_EDGE;
          else col = rr > q.w - 0.6 && q.w > 2.4 ? SMOKE_MID : SMOKE_CORE;
          p.px(X, Y, col);
        }
      }
    }
  }
}

export function drawSparks(p, ox, a) {
  for (let j = 0; j < 18; j += 1) {
    const age = a - (0.7 + j * 0.15);
    if (age <= 0 || age > 0.4) continue;
    const x = ox + BALL_C.x + (hash(j + 40) - 0.5) * 50;
    const y = BALL_C.y - 8 - hash(j + 70) * 46;
    const big = age > 0.1 && age < 0.28 ? 2 : 1;
    sparkle(p, x, y, j % 3 ? "#ffffff" : "#ffd0ec", big);
  }
}

/**
 * ox：攤位左邊界。fx：這次發光開始後經過的秒數（沒有在發光就給 -1）。spell：手指晃動幅度。
 * card：抽牌姿勢 0＝捧水晶球、1＝水晶球變成牌飄在兩手之間。
 */
export function drawBoothArt(p, ox, t, { fx = -1, spell = 0, card = 0 } = {}) {
  const g = p.g;
  const flare = flareLight(fx);
  g.save();
  g.beginPath();
  g.rect(ox, 0, 97, H);
  g.clip();
  const dr = (im, dx = 0, dy = 0) => g.drawImage(im, Math.round(ox + dx), Math.round(dy));
  // 底圖
  dr(BIMG.noball);
  if (flare > 0) { g.globalAlpha = flare; dr(BIMG.noball_glow); g.globalAlpha = 1; }
  // 呼吸：大約 3.4 秒一次，頭和肩膀慢慢往下沉 2 格再回來（0 → 1 → 2 → 1 → 0）
  const breath = Math.round(((1 - Math.cos((t * Math.PI * 2) / 3.4)) / 2) * 2);
  if (breath > 0) {
    g.drawImage(BIMG.noball, 0, 0, 97, 46, ox, breath, 97, 46);
    if (flare > 0) { g.globalAlpha = flare; g.drawImage(BIMG.noball_glow, 0, 0, 97, 46, ox, breath, 97, 46); g.globalAlpha = 1; }
  }

  // 燭火閃爍
  FLAMES.forEach((f, k) => {
    const s = Math.floor(t * 7 + k * 2) % 4;
    if (s === 1) p.px(ox + f.x, f.y - 1, "#ffcf6b");
    if (s === 2) { p.px(ox + f.x, f.y - 1, "#ffcf6b"); p.px(ox + f.x, f.y - 2, "#fff4cf"); }
    if (s === 3) p.px(ox + f.x + (k ? 1 : -1), f.y, "#ffcf6b");
  });

  // 水晶球：抽牌時縮成一道光
  const shrink = Math.max(0, 1 - card / 0.4);
  if (shrink > 0) {
    const sz = 97 * shrink, sh = 144 * shrink;
    const bx = ox + BALL_C.x - BALL_C.x * shrink, by = BALL_C.y - BALL_C.y * shrink;
    g.drawImage(BIMG.ball, Math.round(bx), Math.round(by), Math.round(sz), Math.round(sh));
    if (flare > 0) { g.globalAlpha = flare; g.drawImage(BIMG.ball_glow, Math.round(bx), Math.round(by), Math.round(sz), Math.round(sh)); g.globalAlpha = 1; }
    if (shrink > 0.8) {
      // 球裡的漩渦
      for (let k = 0; k < 10; k += 1) {
        const a = t * (1 + spell) + k * 0.63;
        const r = 3 + (k % 5) * 2.6;
        p.px(ox + BALL_C.x + Math.cos(a) * r, BALL_C.y + Math.sin(a) * r * 0.8, k % 3 ? "#fff0d0" : "#ffe08a");
      }
    }
  }

  // 牌：在兩手之間飄著，下面有一圈光
  const cu = Math.max(0, Math.min(1, (card - 0.35) / 0.35));
  if (cu > 0) {
    const bob = Math.round(Math.sin(t * 2) * 1.5);
    g.globalAlpha = 0.25 * cu + 0.08 * Math.sin(t * 3);
    p.tri(ox + 38, 90, ox + 59, 90, ox + 48.5, 66, "#ff8fd0");
    g.globalAlpha = 0.55 * cu;
    p.oval(ox + 48.5, 91, 15, 3, "#ff6fc0");
    g.globalAlpha = 0.9 * cu;
    p.oval(ox + 48.5, 91, 9, 2, "#ffd0ec");
    g.globalAlpha = 1;
    floatingCard(p, ox + 48.5, 70 + bob, ease(cu), t);
    if (Math.floor(t * 3) % 3 === 0) sparkle(p, ox + 40 + ((t * 7) % 18), 62 + ((t * 5) % 14), "#ffffff", 1);
  }

  // 兩隻手：平常手指輕晃；抽牌時往兩側移過去捧著牌
  const e = ease(Math.min(1, card));
  const wig = Math.sin(t * 2.2) > 0 ? 1 : 0;
  // 手不跟頭一起動：各自慢半拍、只動 1 格；右手偶爾自己左右挪一格（像真人一樣不同步）
  const bob = (lag, period) => Math.round((1 - Math.cos(((t - lag) * Math.PI * 2) / period)) / 2);
  const handL = bob(0.8, 3.4);
  const handR = bob(1.2, 3.7);
  const driftR = Math.sin(t * 0.9 + 1.3) > 0.85 ? -1 : 0;
  const lx = -3 * e, ly = 9 * e + (spell ? wig : 0) + handL;
  const rx = 6 * e - (spell ? wig : 0) + driftR, ry = -6 * e + handR;
  dr(BIMG.hand_l, lx, ly);
  dr(BIMG.hand_r, rx, ry);
  if (flare > 0) {
    g.globalAlpha = flare;
    dr(BIMG.hand_l_glow, lx, ly);
    dr(BIMG.hand_r_glow, rx, ry);
    g.globalAlpha = 1;
  }

  // 煙霧往上飄、細碎的閃光
  if (fx >= 0 && fx <= FLARE_LEN) {
    drawWisps(p, ox, fx);
    drawSparks(p, ox, fx);
  }

  // 球變成牌的那一瞬間：一道白光
  if (card > 0.3 && card < 0.5) {
    g.globalAlpha = 1 - Math.abs(card - 0.4) / 0.1;
    p.disc(ox + BALL_C.x, BALL_C.y - 4, 10, "#ffffff");
    g.globalAlpha = 1;
  }
  g.restore();
}

/** 像素問號（9×13），有深色外框。 */
export function drawQuestion(p, x, y, color = "#c58ae0", edge = "#120e24") {
  const rows = ["001111100", "011111110", "111000111", "110000011", "000000111", "000001110", "000011100", "000111000", "000110000", "000110000", "000000000", "000110000", "000110000"];
  rows.forEach((row, j) => [...row].forEach((b, i) => {
    if (b !== "1") return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + i + dx, y + j + dy, edge);
  }));
  rows.forEach((row, j) => [...row].forEach((b, i) => b === "1" && p.px(x + i, y + j, color)));
}
