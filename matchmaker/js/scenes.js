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
    // 一台冷色的車開過去，車燈照亮雨絲
    const carX = ((t * 30) % 160) - 50;
    if (carX > -30 && carX < 80) {
      p.rect(carX, 28, 26, 5, "#2a7ad8");
      p.rect(carX + 5, 24, 15, 4, "#4a9aff");
      p.rect(carX + 7, 25, 5, 2, "#a8e8ff");
      p.rect(carX + 13, 25, 5, 2, "#a8e8ff");
      p.rect(carX + 25, 29, 2, 2, "#fff6a0");
      p.disc(carX + 6, 33, 2, "#120e24");
      p.disc(carX + 20, 33, 2, "#120e24");
      p.g.globalAlpha = 0.35;
      for (let j = 0; j < 4; j += 1) p.rect(carX + 27, 28 + j, 10 + j * 3, 1, "#fff6a0");
      p.g.globalAlpha = 1;
    }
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
    // 暖色的路人在堤防上走過去，只有小人坐著不動
    for (let i = 0; i < 3; i += 1) {
      const x = ((t * (6 + i * 2) + i * 31) % 96) - 12;
      fig(p, x, 40, { color: ["#ff8a3c", "#ffb05a", "#ff6a7a"][i], walk: t * 8 + i, small: true });
    }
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
    // 更多小貓擠在傘下
    for (const [x, c] of [[52, "#ffffff"], [41, "#7a5a4a"], [55, "#ffd27a"]]) {
      p.rect(x, 32, 4, 2, c);
      p.rect(x + 3, 30, 2, 2, c);
      p.px(x + 3, 29, c);
      p.px(x + 4, 29, c);
      p.px(x - 1, 31 - (Math.floor(t * 4 + x) % 2), c);
    }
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
  // 傍晚的廣場，好多好多彩色的人來來去去，掛著燈籠；黑色的小人站在中間，旁邊的人跟他打招呼
  crowd(p, t) {
    sky(p, ["#ff7aa8", "#ff9a8a", "#ffb87a"], "#7a3ab8", 22);
    p.rect(0, 22, SCENE_W, 22, "#7a3ab8");
    p.rect(0, 22, SCENE_W, 1, "#c88ae8");
    // 燈籠串
    for (let x = 2; x < SCENE_W; x += 7) {
      const y = 6 + Math.round(Math.sin(x * 0.18) * 2);
      p.px(x, y - 1, "#3a1a2a");
      p.rect(x - 1, y, 3, 3, Math.floor(t * 2 + x) % 4 ? "#ffd84a" : "#ff5a3c");
    }
    for (let x = 0; x < SCENE_W; x += 1) p.px(x, 5 + Math.round(Math.sin(x * 0.18) * 2), "#3a1a2a");
    // 很多很多人：後面一排小的、前面一排大的，往兩個方向走
    const cols = ["#ffd84a", "#38e0ff", "#ff4fd0", "#7cff6a", "#ff8a3c", "#ffffff", "#a88aff", "#ff4f6a"];
    for (let i = 0; i < 12; i += 1) {
      const dir = i % 2 ? 1 : -1;
      const x = ((i * 23 + dir * t * (4 + (i % 3))) % 86 + 86) % 86 - 7;
      fig(p, x, 30, { color: cols[i % cols.length], walk: t * 7 + i, small: true });
    }
    for (let i = 0; i < 8; i += 1) {
      const dir = i % 2 ? -1 : 1;
      const x = ((i * 29 + 11 + dir * t * (6 + (i % 2) * 2)) % 90 + 90) % 90 - 9;
      if (Math.abs(x - 36) < 5) continue;
      fig(p, x, 40, { color: cols[(i + 3) % cols.length], walk: t * 8 + i });
    }
    // 中間的小人，旁邊兩個人在跟他揮手
    fig(p, 36, 40, {});
    const wave = Math.floor(t * 4) % 2;
    fig(p, 29, 40, { color: "#ffd84a", arm: 1 + wave, flip: false });
    fig(p, 43, 40, { color: "#38e0ff", arm: 1 + (1 - wave), flip: true });
    // 小愛心
    const hy = 26 - ((t * 6) % 10);
    p.px(36, hy, "#ff4f6a");
    p.px(35, hy - 1, "#ff4f6a");
    p.px(37, hy - 1, "#ff4f6a");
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
  // 三條路，盡頭各有一扇不同顏色、會發光的門；小人走向其中一扇推開
  door(p, t) {
    sky(p, ["#1a0a2a", "#22103a", "#2a1448"], "#140820", 22);
    for (let i = 0; i < 6; i += 1) if (Math.floor(t * 2 + i) % 3) p.px((i * 13) % 72, 3 + (i * 7) % 12, "#ffffff");
    const doors = [[14, "#ff3b6a"], [36, "#ffd84a"], [58, "#38e0ff"]];
    const u = Math.min(1, (t % 4.5) / 2.2);
    for (const [x, c] of doors) {
      // 往門延伸的路
      for (let y = 22; y < 44; y += 1) {
        const v = (y - 22) / 22;
        const rx = 36 + (x - 36) * (1 - v);
        p.rect(rx - (1 + v * 3), y, 2 + v * 6, 1, "#3a2050");
      }
      p.rect(x - 4, 9, 9, 13, "#0a0410");
      const open = x === 36 ? Math.round(7 * u) : 0;
      p.g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 3 + x);
      p.rect(x - 6, 7, 13, 17, c);
      p.g.globalAlpha = 1;
      p.rect(x - 3, 10, 7, 12, c);
      if (open) p.rect(x - 3, 10, open, 12, "#ffffff");
      p.frame(x - 4, 9, 9, 13, "#2a0a20");
    }
    const fy = 42 - Math.min(1, (t % 4.5) / 3) * 16;
    fig(p, 36, fy, { walk: t * 8, small: fy < 32 });
  },
  // 清晨的山頂，太陽剛升起，小人張開雙手，鳥往外飛
  sunrise(p, t) {
    const u = (t % 6) / 6;
    sky(p, ["#ff8aa8", "#ffa88a", "#ffc87a", "#ffe08a"], "#3a8a6a", 30);
    const sunY = 30 - u * 8;
    p.disc(36, sunY, 9, "#fff0a0");
    p.disc(36, sunY, 7, "#ffffff");
    p.g.globalAlpha = 0.35;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + t * 0.2;
      p.line(36, sunY, 36 + Math.cos(a) * 22, sunY + Math.sin(a) * 22, "#fff6d0");
    }
    p.g.globalAlpha = 1;
    p.oval(12, 32, 22, 6, "#4aa07a");
    p.oval(62, 33, 22, 6, "#4aa07a");
    p.rect(0, 32, SCENE_W, 12, "#3a8a6a");
    p.oval(36, 36, 18, 5, "#2a6a4a");
    // 花
    for (let i = 0; i < 7; i += 1) p.px(8 + i * 9, 38 + (i % 3), ["#ffb0c8", "#ffffff", "#ffd27a"][i % 3]);
    // 鳥往外飛
    for (let i = 0; i < 4; i += 1) {
      const b = (t * 0.4 + i / 4) % 1;
      const x = 36 + (i % 2 ? 1 : -1) * b * 40, y = 20 - b * 14 + i * 2;
      const w = Math.floor(t * 6 + i) % 2;
      p.px(x, y, "#2a1a24");
      p.px(x - 1, y - w, "#2a1a24");
      p.px(x + 1, y - w, "#2a1a24");
    }
    fig(p, 36, 34, {});
    // 張開的雙手
    const lift = Math.round(Math.sin(t * 1.5) * 1);
    p.rect(32, 24 - lift, 3, 1, ME);
    p.rect(30, 23 - lift, 2, 1, ME);
    p.rect(38, 24 - lift, 3, 1, ME);
    p.rect(41, 23 - lift, 2, 1, ME);
  },
};

export function drawScene(p, id, t) {
  p.g.clearRect(0, 0, SCENE_W, SCENE_H);
  SCENES[id]?.(p, t);
}
