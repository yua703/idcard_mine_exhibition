/**
 * 背景音樂：audio/bgm.mp3 無縫循環。
 *
 * bgm.mp3 已經把原曲裡四段比較長的空檔（約 0.9～1 秒）剪成 0.45 秒。
 * 這首歌開頭有 0.6 秒的空白，結尾最後一個和弦大約在 115.5 秒開始淡掉。
 * 所以每一輪從 0.55 秒開始播；播到 115.53 秒（最後一個和弦正在淡掉）時，
 * 下一輪就從頭疊上去，上一輪的尾音讓它自然響完、再輕輕收掉。
 * 用 Web Audio 排時間，接縫不會有空白。
 *
 * 瀏覽器規定要先有一次點擊或按鍵才能出聲，所以第一次點畫面或按鍵時才開始。
 * 按 M 可以靜音／取消靜音。
 */
const SRC = "audio/bgm.mp3";
const START = 0.55; // 從這裡開始播（跳過開頭的空白）
const NEXT = 115.53; // 播到這裡就疊上下一輪
const TAIL = 1.2; // 上一輪的尾音再響多久才收掉
const VOLUME = 0.45;

let ctx = null, master = null, buffer = null, started = false, muted = false;

async function load() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const data = await (await fetch(SRC)).arrayBuffer();
  buffer = await ctx.decodeAudioData(data);
}

function playFrom(when) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  src.connect(gain).connect(master);
  const len = NEXT - START;
  gain.gain.setValueAtTime(1, when);
  gain.gain.setValueAtTime(1, when + len);
  gain.gain.linearRampToValueAtTime(0, when + len + TAIL);
  src.start(when, START);
  src.stop(when + len + TAIL + 0.05);
  // 在接縫前 2 秒排好下一輪
  setTimeout(() => playFrom(when + len), Math.max(0, (when + len - ctx.currentTime - 2) * 1000));
}

export async function startBgm() {
  if (started) return;
  started = true;
  try {
    if (!ctx) await load();
    await ctx.resume();
    const now = ctx.currentTime + 0.1;
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(muted ? 0 : VOLUME, now + 2.5); // 第一次慢慢淡入
    playFrom(now);
    document.body.classList.add("bgm-on");
  } catch (e) {
    started = false;
    console.warn("背景音樂無法播放", e);
  }
}

export function toggleMute() {
  muted = !muted;
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.2);
  return muted;
}

// 第一次點畫面或按鍵就開始
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => startBgm(), { once: false, passive: true });
