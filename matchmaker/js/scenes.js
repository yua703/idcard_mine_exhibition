/**
 * 人生節點的九段小畫面（72×44 像素，會一直循環動）。
 * 中間黑色的小人就是觀眾自己。沒有文字，只用畫面說故事。
 * 之後想換成手繪圖：把 drawScene 裡對應的函式改成 drawImage 就好。
 */
export const SCENE_W = 72;
export const SCENE_H = 44;
const ME = "#0a0610";

/** 小人：腳在 (x, y)。 */
function fig(p, x, y, { color = ME, walk = 0, flip = false, small = false, arm = 0 } = {}) {
  x = Math.round(x);
  y = Math.round(y);
  const h = small ? 0.7 : 1;
  const step = Math.round(Math.sin(walk) * 1.4);
  p.rect(x - 1, y - Math.round(4 * h), 1, Math.round(4 * h), color);
  p.rect(x + 1, y - Math.round(4 * h), 1, Math.round(4 * h), color);
  if (walk) {
    p.rect(x - 1 + step, y - 1, 1, 1, color);
    p.rect(x + 1 - step, y - 1, 1, 1, color);
  }
  p.rect(x - 1, y - Math.round(9 * h), 3, Math.round(5 * h), color);
  p.oval(x, y - Math.round(11 * h), small ? 1 : 2, small ? 1 : 2, color);
  if (arm) p.rect(flip ? x - 3 : x + 2, y - Math.round(8 * h) - arm, 1, 3, color);
}

function sky(p, top, bottom, split = 30) {
  for (let y = 0; y < SCENE_H; y += 1) {
    const c = y < split ? top[Math.min(top.length - 1, Math.floor((y / split) * top.length))] : bottom;
    p.rect(0, y, SCENE_W, 1, c);
  }
}

function rain(p, t, color = "#7af0ff", n = 22, from = 0, slant = 1) {
  for (let i = 0; i < n; i += 1) {
    const x = (i * 37 + Math.floor(t * 18 * slant)) % (SCENE_W + 10) - 5;
    const y = (i * 23 + t * 70) % (SCENE_H + 6) - 4;
    if (y < from) continue;
    p.rect(x, y, 1, 3, color);
  }
}

const SCENES = {
  // 下雨，小人一個人在公車站牌下躲雨等
  rainWait(p, t) {
    sky(p, ["#3b2bd6", "#5a2ee0", "#7a3cff"], "#ff4fa0", 34);
    p.rect(0, 34, SCENE_W, 1, "#ffc2e0");
    p.rect(14, 12, 30, 3, "#ffd84a");
    p.rect(15, 15, 1, 19, "#ffd84a");
    p.rect(42, 15, 1, 19, "#ffd84a");
    p.rect(52, 10, 1, 24, "#e8e0ff");
    p.disc(52, 9, 4, "#ffd84a");
    p.rect(51, 8, 3, 2, "#ff4f6a");
    rain(p, t);
    // 雨不會淋進站牌底下
    p.rect(16, 15, 26, 19, "#5a2ee099");
    const look = Math.floor(t / 1.6) % 2;
    fig(p, 29, 34);
    p.px(look ? 27 : 31, 23, "#ffd84a");
    for (let i = 0; i < 3; i += 1) p.rect(((i * 25 + t * 6) % 72), 37 + i * 2, 4, 1, "#ff8ac4");
  },
  // 黃昏的堤防，小人一個人坐著看海
  seawall(p, t) {
    sky(p, ["#ff5a3c", "#ff7a48", "#ff9a5a", "#ffb870"], "#1a5ab8", 24);
    p.disc(50, 24, 7, "#ffe14a");
    p.rect(0, 24, SCENE_W, 20, "#1a5ab8");
    for (let i = 0; i < 6; i += 1) {
      const y = 26 + i * 3;
      const x = ((i * 19 + t * (6 + i)) % 90) - 10;
      p.rect(x, y, 6 + i, 1, i % 2 ? "#4a8ae0" : "#ffb870");
    }
    for (let y = 25; y < 34; y += 2) p.rect(46 + ((y * 3) % 5), y, 8 - (y - 25) / 2, 1, "#ffd27a");
    p.rect(0, 34, SCENE_W, 10, "#5a4a58");
    p.rect(0, 34, SCENE_W, 1, "#8a7a88");
    fig(p, 22, 34, {});
    p.rect(21, 32, 5, 2, ME);
    for (let i = 0; i < 2; i += 1) {
      const x = ((t * 7 + i * 30) % 80) - 4;
      p.px(x, 10 + i * 4, "#2a1a24");
      p.px(x - 1, 9 + i * 4 + (Math.floor(t * 4) % 2), "#2a1a24");
      p.px(x + 1, 9 + i * 4 + (Math.floor(t * 4) % 2), "#2a1a24");
    }
  },
  // 大樹下下著雨，小人替一隻小貓撐傘，自己淋濕
  umbrella(p, t) {
    sky(p, ["#1a6a4a", "#1e7a52", "#22885a"], "#3a8a2a", 34);
    p.rect(0, 34, SCENE_W, 10, "#2e6a22");
    p.rect(10, 8, 4, 26, "#4a2a18");
    p.oval(12, 6, 16, 8, "#0f4a2a");
    p.oval(10, 4, 11, 5, "#15603a");
    rain(p, t, "#b8ffd8", 24);
    for (let yy = -5; yy <= 0; yy += 1) {
      const hw = Math.round(8 * Math.sqrt(1 - (yy / 5.5) ** 2));
      p.rect(46 - hw, 26 + yy, hw * 2 + 1, 1, "#ff2e63");
    }
    p.rect(44, 22, 1, 4, "#ff9ab4");
    p.rect(48, 22, 1, 4, "#ff9ab4");
    p.rect(46, 26, 1, 5, "#2a1a24");
    // 小貓
    p.rect(46, 31, 5, 3, "#ffb347");
    p.rect(50, 29, 3, 3, "#ffb347");
    p.px(50, 28, "#ffb347");
    p.px(52, 28, "#ffb347");
    p.px(45, 30 + (Math.floor(t * 3) % 2), "#ffb347");
    fig(p, 40, 34, { arm: 2 });
    p.rect(41, 26, 5, 1, ME);
    const d = Math.floor(t * 6) % 3;
    p.px(39 + d, 25 + d * 2, "#b8ffd8");
  },
  // 兩個人牽著紅線，線突然斷了，小人轉身
  cut(p, t) {
    sky(p, ["#ff7a59", "#ff8f6a", "#ffa47a"], "#ff3d7a", 34);
    p.rect(0, 34, SCENE_W, 1, "#ffd0e0");
    const u = t % 3.2;
    fig(p, 22, 34, { color: "#38e0ff" });
    const broke = u > 1.6;
    const turn = u > 2;
    const mx = turn ? 50 + Math.min(4, (u - 2) * 4) : 50;
    fig(p, mx, 34, { flip: turn, walk: turn ? u * 10 : 0 });
    if (!broke) {
      for (let x = 24; x <= 48; x += 1) p.px(x, 27 + Math.round(Math.sin(x * 0.4 + t * 3) * 0.6), "#ff1e3c");
    } else {
      const k = Math.min(6, (u - 1.6) * 14);
      for (let x = 24; x <= 34; x += 1) p.px(x, 27 + Math.round(((x - 24) / 10) * k), "#ff1e3c");
      for (let x = 38; x <= 48; x += 1) p.px(x, 27 + Math.round(((48 - x) / 10) * k), "#ff1e3c");
      if (u < 2) {
        p.px(35, 25, "#ffffff");
        p.px(37, 29, "#ffffff");
        p.px(36, 27, "#ffe14a");
      }
    }
  },
  // 月台：火車開走了，紅線還纏在小人手上
  bound(p, t) {
    sky(p, ["#3a4a6a", "#44567a", "#4e628a"], "#2a2a3a", 30);
    p.rect(0, 30, SCENE_W, 14, "#2a2a3a");
    p.rect(0, 30, SCENE_W, 2, "#ffd84a");
    for (let x = 0; x < SCENE_W; x += 8) p.rect(x, 6, 1, 24, "#2a3448");
    p.rect(0, 5, SCENE_W, 2, "#2a3448");
    const u = (t % 4) / 4;
    const tx = 20 - u * 70;
    p.rect(tx - 40, 16, 44, 12, "#e8e0ff");
    p.rect(tx - 40, 18, 44, 3, "#ff4fd0");
    for (let i = 0; i < 4; i += 1) p.rect(tx - 36 + i * 10, 22, 6, 4, "#7af0ff");
    p.rect(tx + 2, 17, 2, 10, "#c8c0e0");
    fig(p, 50, 30, { arm: 1, flip: true });
    for (let x = Math.max(0, tx + 2); x <= 47; x += 1) p.px(x, 22 + Math.round(Math.sin(x * 0.3 + t * 4) * 0.8), "#ff1e3c");
    for (let i = 0; i < 3; i += 1) p.rect(48, 22 + i * 2, 5, 1, "#ff1e3c");
  },
  // 小人站在鏡子前，鏡子裡的自己裂開
  crack(p, t) {
    sky(p, ["#8a2be2", "#9b3cf0", "#ac4dff"], "#ffd84a", 36);
    p.rect(36, 4, 26, 34, "#c99a14");
    p.rect(38, 6, 22, 30, "#9ee8ff");
    p.rect(38, 6, 22, 8, "#c8f4ff");
    fig(p, 49, 34, { color: "#3a2a5a" });
    fig(p, 22, 38);
    const u = (t % 3) / 3;
    const n = Math.min(6, Math.floor(u * 10));
    const pts = [[49, 6], [46, 12], [51, 17], [47, 23], [52, 29], [48, 36]];
    for (let i = 0; i < n - 1 && i < pts.length - 1; i += 1) p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], "#ffffff");
    if (n >= 4) p.line(47, 23, 40, 20, "#ffffff");
    if (n >= 5) p.line(51, 17, 58, 13, "#ffffff");
  },
  // 深夜，小人在檯燈下一直敲電腦
  night(p, t) {
    sky(p, ["#1a1060", "#22147a", "#2a1890"], "#ff5a8a", 30);
    p.rect(6, 4, 22, 16, "#3a2aa0");
    p.disc(20, 10, 3, "#ffe14a");
    p.disc(21, 9, 2, "#3a2aa0");
    for (let i = 0; i < 4; i += 1) if (Math.floor(t * 2 + i) % 3) p.px(9 + i * 4, 6 + (i % 2) * 8, "#ffffff");
    p.rect(30, 30, 40, 2, "#ffd84a");
    p.rect(32, 32, 2, 12, "#ffd84a");
    p.rect(66, 32, 2, 12, "#ffd84a");
    p.rect(56, 18, 1, 12, "#ffe14a");
    p.rect(52, 16, 7, 3, "#ffe14a");
    for (let y = 19; y < 30; y += 1) {
      const w = Math.round((y - 19) * 0.8);
      p.g.globalAlpha = 0.35;
      p.rect(55 - w, y, w * 2 + 2, 1, "#fff6a0");
      p.g.globalAlpha = 1;
    }
    p.rect(40, 23, 10, 7, "#38e0ff");
    p.rect(41, 24, 8, 5, Math.floor(t * 4) % 2 ? "#a8f8ff" : "#7af0ff");
    p.rect(38, 29, 14, 1, "#e8e0ff");
    fig(p, 34, 34, {});
    p.rect(35, 26 + (Math.floor(t * 8) % 2), 4, 1, ME);
  },
  // 小人推開一扇發光的門，門外是很鮮豔的新世界
  door(p, t) {
    sky(p, ["#5a0a4a", "#6a0e58", "#7a1266"], "#3a0a30", 36);
    const u = Math.min(1, (t % 4) / 2);
    const cols = ["#ff3355", "#ff8a2a", "#ffd84a", "#46e0a8", "#38a8ff", "#8f5cff"];
    p.rect(34, 6, 20, 30, "#2a0420");
    const open = Math.round(18 * u);
    for (let x = 0; x < open; x += 1) {
      for (let y = 0; y < 28; y += 1) {
        const k = Math.floor((x + y * 0.5 - t * 6) / 3);
        p.px(35 + x, 7 + y, cols[((k % 6) + 6) % 6]);
      }
    }
    p.rect(35 + open, 7, Math.max(1, 18 - open), 28, "#c9a24a");
    p.frame(33, 5, 22, 32, "#ffd84a");
    for (let i = 0; i < 8 && u > 0.3; i += 1) {
      const x = 44 - ((t * 10 + i * 9) % 40);
      p.px(x, 36 + (i % 3), cols[i % 6]);
    }
    const fx = u < 1 ? 22 : 22 + Math.min(18, ((t % 4) - 2) * 9);
    fig(p, fx, 36, { walk: u >= 1 ? t * 9 : 0 });
  },
  // 山頂的岔路，好幾條路往遠方延伸，小人慢慢往前走
  road(p, t) {
    sky(p, ["#7af0d8", "#5ad8c8", "#3ac0b8"], "#1a8a6a", 16);
    p.oval(14, 18, 18, 6, "#2aa088");
    p.oval(58, 17, 20, 7, "#2aa088");
    p.rect(0, 18, SCENE_W, 26, "#1a8a6a");
    for (let i = 0; i < 3; i += 1) p.oval(((i * 30 + t * 3) % 90) - 10, 6 + i * 3, 5, 1, "#e8fff8");
    const roads = [[-26, "#ffe9a0"], [0, "#fff6d0"], [26, "#ffe9a0"]];
    for (const [dx, c] of roads) {
      for (let y = 18; y < 44; y += 1) {
        const v = (y - 18) / 26;
        const x = 36 + dx * (1 - v) * 1.1;
        const w = Math.round(1 + v * 5);
        p.rect(x - w / 2, y, w, 1, c);
      }
    }
    const u = (t % 5) / 5;
    fig(p, 36, 43 - u * 10, { walk: t * 6, small: u > 0.5 });
  },
};

export function drawScene(p, id, t) {
  p.g.clearRect(0, 0, SCENE_W, SCENE_H);
  SCENES[id]?.(p, t);
}
