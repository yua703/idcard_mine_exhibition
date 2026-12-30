/**
 * 電視端的聲音：背景音樂、剪刀音效、媒婆說話的「嗶嗶」聲。
 *
 * ── 背景音樂：audio/bgm.mp3 無縫循環 ──
 * bgm.mp3 已經把原曲裡四段比較長的空檔（約 0.9～1 秒）剪成 0.45 秒。
 * 這首歌開頭有 0.6 秒的空白，結尾最後一個和弦大約在 115.5 秒開始淡掉。
 * 所以每一輪從 0.55 秒開始播；播到 115.53 秒（最後一個和弦正在淡掉）時，
 * 下一輪就從頭疊上去，上一輪的尾音讓它自然響完、再輕輕收掉。
 * 用 Web Audio 排時間，接縫不會有空白。
 *
 * ── 媒婆說話 ──
 * 不是真的配音：每打出一個字，就發出一聲很短的電子音（像復古遊戲的對話框）。
 * 音色是方波＋三角波再濾掉高音，比較低、比較溫；音高每個字在幾個音之間輕輕跳，
 * 聽起來像在說話，但聽不清楚在說什麼。
 *
 * 瀏覽器規定要先有一次點擊或按鍵才能出聲，所以第一次點畫面或按鍵時才開始。
 * 按 M 可以全部靜音／取消靜音。
 */
const BGM = "audio/bgm.mp3";
const START = 0.55; // 從這裡開始播（跳過開頭的空白）
const NEXT = 115.53; // 播到這裡就疊上下一輪
const TAIL = 1.2; // 上一輪的尾音再響多久才收掉
const MUSIC_VOL = 0.45;

// 媒婆的聲音：基準音高（Hz）、每個字會跳到的音（半音）、一聲多長（秒）、音量
const VOICE = { base: 196, steps: [0, 2, 3, 5, 0, -2], len: 0.055, vol: 0.13 };

let ctx = null, out = null, music = null, sfx = null, bgmBuf = null;
const buffers = {};
let started = false, muted = false;

async function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain();
  out.connect(ctx.destination);
  music = ctx.createGain();
  music.gain.value = 0;
  music.connect(out);
  sfx = ctx.createGain();
  sfx.connect(out);
  const load = async (url) => ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  [bgmBuf, buffers.scissors] = await Promise.all([load(BGM), load("audio/scissors.mp3")]);
}

function playFrom(when) {
  const src = ctx.createBufferSource();
  src.buffer = bgmBuf;
  const gain = ctx.createGain();
  src.connect(gain).connect(music);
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
    if (!ctx) await init();
    await ctx.resume();
    const now = ctx.currentTime + 0.1;
    music.gain.setValueAtTime(0, now);
    music.gain.linearRampToValueAtTime(MUSIC_VOL, now + 2.5); // 第一次慢慢淡入
    playFrom(now);
    document.body.classList.add("bgm-on");
  } catch (e) {
    started = false;
    console.warn("聲音無法播放", e);
  }
}

const ready = () => ctx && ctx.state === "running";

export function toggleMute() {
  muted = !muted;
  if (ctx) out.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.15);
  return muted;
}

/** 背景音樂壓小（剪紅線之後的安靜）或恢復。 */
export function duckMusic(on, seconds = 0.6) {
  if (!ready()) return;
  music.gain.cancelScheduledValues(ctx.currentTime);
  music.gain.setTargetAtTime(on ? MUSIC_VOL * 0.15 : MUSIC_VOL, ctx.currentTime, seconds / 3);
}

/** 播一次音效（目前有：scissors）。 */
export function playSfx(name, gain = 1) {
  if (!ready() || !buffers[name]) return;
  const src = ctx.createBufferSource();
  src.buffer = buffers[name];
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(sfx);
  src.start();
}

/** 媒婆說話：打出一個字就嗶一聲。 */
let lastBlip = 0, stepIdx = 0;
export function blip(ch) {
  if (!ready() || /[\s，。、！？…—「」：；,.!?]/.test(ch)) return;
  const now = ctx.currentTime;
  if (now - lastBlip < 0.05) return;
  lastBlip = now;
  // 音高在幾個音之間跳，偶爾隨機換一個，像說話的抑揚頓挫
  stepIdx = Math.random() < 0.35 ? Math.floor(Math.random() * VOICE.steps.length) : (stepIdx + 1) % VOICE.steps.length;
  const f = VOICE.base * 2 ** (VOICE.steps[stepIdx] / 12);
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1700;
  lp.connect(g).connect(sfx);
  const o1 = ctx.createOscillator();
  o1.type = "square";
  o1.frequency.value = f;
  const o2 = ctx.createOscillator();
  o2.type = "triangle";
  o2.frequency.value = f * 2;
  const g2 = ctx.createGain();
  g2.gain.value = 0.35;
  o1.connect(lp);
  o2.connect(g2).connect(lp);
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(VOICE.vol, now + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, now + VOICE.len);
  for (const o of [o1, o2]) {
    o.start(now);
    o.stop(now + VOICE.len + 0.02);
  }
}

// 第一次點畫面或按鍵就開始
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => startBgm(), { passive: true });
