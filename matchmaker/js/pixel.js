/**
 * 極簡像素畫筆：所有座標都取整數，一格就是一個像素，不做反鋸齒。
 * 畫在小畫布上，再用 CSS image-rendering: pixelated 放大。
 */
export function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return c;
}

export class Pen {
  constructor(g) {
    this.g = g;
  }
  px(x, y, c) {
    this.g.fillStyle = c;
    this.g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  rect(x, y, w, h, c) {
    this.g.fillStyle = c;
    this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  frame(x, y, w, h, c) {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }
  /** 實心橢圓（中心 cx,cy，半徑 rx,ry）。 */
  oval(cx, cy, rx, ry, c) {
    this.g.fillStyle = c;
    for (let y = -ry; y <= ry; y += 1) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2)));
      this.g.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  }
  disc(cx, cy, r, c) {
    this.oval(cx, cy, r, r, c);
  }
  ring(cx, cy, r, c) {
    for (let a = 0; a < 360; a += 4) {
      const t = (a * Math.PI) / 180;
      this.px(cx + Math.cos(t) * r, cy + Math.sin(t) * r, c);
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  /** 實心三角形。 */
  tri(ax, ay, bx, by, cx, cy, c) {
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const edges = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]];
    this.g.fillStyle = c;
    for (let y = minY; y <= maxY; y += 1) {
      const xs = [];
      for (const [x0, y0, x1, y1] of edges) {
        if ((y >= y0 && y < y1) || (y >= y1 && y < y0)) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
      if (xs.length >= 2) {
        const l = Math.round(Math.min(...xs)), r = Math.round(Math.max(...xs));
        this.g.fillRect(l, y, r - l + 1, 1);
      }
    }
  }
}

/** 小型 3×5 數字／符號之外的文字都交給 HTML，這裡只放像素心形等小圖示。 */
export function heart(p, x, y, c) {
  const rows = ["01010", "11111", "11111", "01110", "00100"];
  rows.forEach((row, j) => [...row].forEach((b, i) => b === "1" && p.px(x + i, y + j, c)));
}

export function sparkle(p, x, y, c, s = 1) {
  p.px(x, y, c);
  for (let k = 1; k <= s; k += 1) {
    p.px(x + k, y, c); p.px(x - k, y, c); p.px(x, y + k, c); p.px(x, y - k, c);
  }
}
