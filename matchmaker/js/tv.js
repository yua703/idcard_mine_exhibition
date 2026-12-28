/**
 * 電視端：媒婆舞台。整個體驗的流程都由這裡決定，手機只送出動作。
 *
 * 隱藏按鍵（給工作人員）：
 *   空白鍵（或 Enter）：播全螢幕剪紅線動畫，然後回到 QR code，換下一位觀眾
 *   D：顯示／隱藏除錯資訊　F：全螢幕
 *
 * 測試用快捷鍵（不用手機也能看每一幕）：
 *   N：替手機做下一個動作（一步一步看）
 *   1 開場　2 拼面相　3 洗牌　4 抽牌　5 看牌提問　6 選人　7 擲筊　8 揭曉
 *   （數字鍵會快轉到那一幕，然後停下來，用 N 或手機繼續）
 */
import { PARTS, FRAGMENTS, FRAGMENT, CARD, TAG_COLOR, TRAIT_WORD, TRAIT_READ, CAND_INTRO, num } from "./data.js";
import { counts, topTags, dealCards, pickCandidates, throwBlocks, rejectLine, reasons } from "./match.js";
import { Pen } from "./pixel.js";
import * as art from "./art.js";
import { openLink, newRoom } from "./link.js";

const $ = (id) => document.getElementById(id);
const cv = $("stage");
const g = cv.getContext("2d");
g.imageSmoothingEnabled = false;
const pen = new Pen(g);
const face = art.faceCanvas();
const face2 = art.faceCanvas();
const ui = $("ui");

// ───────── 狀態 ─────────
let S;
let tok = 0;
let link = null;
let lastAct = 0;
const anim = { fly: null, flash: 0, flip: null, throwAt: 0, cut: 0, hearts: [], shuffle: 0 };
// 版面：split＝左邊佔的比例；curtain＝全螢幕布幕打開的程度（0 關、1 開）。
const IDLE_SPLIT = 0.34, PLAY_SPLIT = 0.62;
const lay = { split: IDLE_SPLIT, splitTo: IDLE_SPLIT, curtain: 1, curtainTo: 1, speed: 1 / 50, card: 0 };

function fresh() {
  return {
    phase: "idle",
    room: newRoom(),
    ready: false,
    busy: false,
    part: 0,
    face: {},
    shuffle: 0,
    cards: [],
    cardIdx: -1,
    cardRejected: [],
    question: "",
    answered: false,
    wish: null,
    cands: [],
    chosen: -1,
    advice: null,
    adviceUsed: false,
    rejections: 0,
    res: null,
    resText: "",
    match: null
  };
}

const faceList = () => PARTS.map((p) => S.face[p.id]).filter(Boolean);

function publicState() {
  return {
    phase: S.phase,
    room: S.room,
    ready: S.ready,
    busy: S.busy,
    part: S.part,
    face: S.face,
    shuffle: S.shuffle,
    cards: S.cards.map((c, i) => (i === S.cardIdx || S.cardRejected.includes(i) ? c : { hidden: true })),
    cardIdx: S.cardIdx,
    cardRejected: S.cardRejected,
    question: S.question,
    answered: S.answered,
    wish: S.wish,
    cands: S.cands.map((c, i) => ({ n: i + 1, poem: c.d.poem, intro: CAND_INTRO[c.kind] ?? CAND_INTRO.other, rejected: !!c.rejected })),
    chosen: S.chosen,
    advice: S.advice,
    res: S.res,
    resText: S.resText,
    match: S.match
  };
}

let pushQueued = false;
function push() {
  if (pushQueued) return;
  pushQueued = true;
  queueMicrotask(() => {
    pushQueued = false;
    link?.send({ type: "state", s: publicState() });
    renderUI();
  });
}

function set(patch) {
  Object.assign(S, patch);
  push();
}

// ───────── 說話 ─────────
const speech = { text: "", shown: 0, talking: false };
function cancelled(t) {
  if (t !== tok) throw new Error("cancelled");
}
// SPEED：快轉時把所有等待縮短（快捷鍵跳幕用）
let SPEED = 1;
const sleep = (ms, t = tok) =>
  new Promise((res, rej) => setTimeout(() => (t === tok ? res() : rej(new Error("cancelled"))), ms * SPEED));

let sayId = 0;
async function say(text, hold = 1400) {
  const t = tok;
  const id = ++sayId;
  speech.text = text;
  speech.shown = 0;
  speech.talking = true;
  renderSpeech();
  while (speech.shown < text.length) {
    await sleep(45, t);
    if (id !== sayId) throw new Error("cancelled"); // 被下一句打斷，這段流程就停在這裡
    speech.shown += 1;
    renderSpeech();
  }
  speech.talking = false;
  await sleep(hold, t);
  if (id !== sayId) throw new Error("cancelled");
}

function renderSpeech() {
  $("lineText").textContent = speech.text.slice(0, speech.shown);
}

// ───────── 流程 ─────────
function reset() {
  tok += 1;
  link?.close();
  S = fresh();
  Object.assign(anim, { fly: null, flash: 0, flip: null, throwAt: 0, cut: 0, hearts: [], shuffle: 0 });
  Object.assign(lay, { split: IDLE_SPLIT, splitTo: IDLE_SPLIT, curtain: 1, curtainTo: 1 });
  anim.cutScene = 0;
  document.body.classList.remove("cutscene");
  link = openLink(S.room, "tv", onMessage, (st) => ($("netState").textContent = st));
  drawQR();
  speech.text = "";
  speech.shown = 0;
  renderSpeech();
  push();
}

/** 空白鍵：全螢幕剪紅線動畫，然後回到 QR code。 */
let closing = false;
async function closeAndReset() {
  if (closing || S.phase === "idle") return;
  closing = true;
  tok += 1;
  const t = tok;
  try {
    set({ phase: "bye", busy: true });
    anim.cutScene = performance.now();
    document.body.classList.add("cutscene");
    await sleep(3500, t);
  } catch {}
  closing = false;
  reset();
}

async function run(fn) {
  const t = tok;
  try {
    await fn(t);
  } catch (e) {
    if (e.message !== "cancelled") console.error(e);
  }
}

function onMessage(msg) {
  if (msg.type === "hello") {
    push();
    if (S.phase === "idle") run(intro);
    return;
  }
  if (msg.type !== "act" || S.busy) return;
  lastAct = Date.now();
  const a = msg.a;
  if (a === "start" && S.phase === "intro" && S.ready) run(startFace);
  else if (a === "place" && S.phase === "face" && msg.part === S.part) run(() => place(msg.id));
  else if (a === "seal" && S.phase === "seal") run(seal);
  else if (a === "shuffle" && S.phase === "shuffle") shuffle(msg.d);
  else if (a === "pick" && S.phase === "pick") run(() => pick(msg.i));
  else if (a === "confirm" && S.phase === "confirm") run(() => confirm(Number(msg.k)));
  else if (a === "choose" && S.phase === "choose") run(() => choose(msg.i));
  else if (a === "advice" && S.phase === "advice") run(() => advice(msg.keep));
  else if (a === "throw" && S.phase === "throw") run(doThrow);
}

async function intro(t) {
  lastAct = Date.now();
  set({ phase: "opening", ready: false, busy: true });
  // 全螢幕布幕：先關上，換好版面，再拉開
  Object.assign(lay, { curtainTo: 0, speed: 1 / 45 });
  await sleep(1200);
  Object.assign(lay, { split: PLAY_SPLIT, splitTo: PLAY_SPLIT });
  await sleep(500);
  Object.assign(lay, { curtainTo: 1, speed: 1 / 85 });
  await sleep(1900);
  set({ phase: "intro" });
  await say("嗯……面相不錯嘛。", 900);
  await say("但長這麼好看，該不會整過形、在隱瞞什麼吧？", 1000);
  await say("人的臉會騙人，心不會。把你心中的臉，拼給我看。", 600);
  cancelled(t);
  set({ ready: true, busy: false });
}

async function startFace() {
  set({ phase: "face", part: 0 });
  await say("先從頭頂開始。在手機上選一片，往上滑給我。", 400);
}

async function place(id) {
  const frag = FRAGMENT[id];
  const part = PARTS.at(S.part);
  if (!frag || frag.part !== part.id) return;
  set({ busy: true });
  anim.fly = { id, part: part.id, t0: performance.now() };
  await sleep(750);
  anim.fly = null;
  addHearts(MID, 60, 4, TAG_COLOR[frag.tag]);
  set({ face: { ...S.face, [part.id]: id }, part: S.part + 1, busy: false });
  if (S.part >= PARTS.length) {
    set({ phase: "seal" });
    await say(frag.quip, 900);
    await say("拼好了？搖一搖手機，把這張臉定型。", 400);
  } else {
    say(frag.quip + "　下一個，" + PARTS.at(S.part).name + "。", 600).catch(() => {});
  }
}

async function seal() {
  set({ busy: true, phase: "read" });
  anim.flash = performance.now();
  await sleep(700);
  const f = faceList();
  const c = counts(f);
  const [a, b] = topTags(f);
  await say(`你這張臉，${num(c[a])}分${TRAIT_WORD[a]}、${num(c[b])}分${TRAIT_WORD[b]}。`, 900);
  await say(TRAIT_READ[a], 1200);
  set({ phase: "shuffle", shuffle: 0, busy: false });
  await say("來，用手指在手機上攪一攪，幫你洗牌。", 300);
}

let shuffleDone = false;
function shuffle(d) {
  if (shuffleDone) return;
  anim.shuffle = Math.min(1, anim.shuffle + 0.25);
  const v = Math.min(1, S.shuffle + Math.min(d, 400) / 3200);
  set({ shuffle: v });
  if (v >= 1) {
    shuffleDone = true;
    run(afterShuffle);
  }
}

async function afterShuffle() {
  set({ busy: true });
  await say("好……我大概知道你是怎樣的人了。", 800);
  set({ cards: dealCards(faceList()), cardIdx: -1, cardRejected: [], phase: "pick", busy: false });
  shuffleDone = false;
  await say("抽一張。看看你現在的運勢，還有你命中需要的貴人。", 300);
}

async function pick(i) {
  if (i < 0 || i > 2 || S.cardRejected.includes(i)) return;
  set({ busy: true, cardIdx: i, answered: false, question: "" });
  anim.flip = { i, t0: performance.now() };
  await sleep(800);
  const c = S.cards.at(i);
  const card = CARD[c.tag];
  await say(`${card.star}……${card.fortune}`, 900);
  const q = card.ask[c.kind];
  if (S.cardRejected.length >= 2) {
    await say(q.replace(/？$/, "。") + "這是最後一張，牌不會騙你。", 900);
    return acceptCard(0);
  }
  set({ question: q });
  await say(q, 200);
  set({ phase: "confirm", busy: false });
}

/** 回答媒婆的問題：0 被說中了、1 有一點、2 完全不是（換一張）。 */
async function confirm(k) {
  if (k === 0 || k === 1) return acceptCard(k);
  const rejected = [...S.cardRejected, S.cardIdx];
  set({ busy: true, cardRejected: rejected, question: "" });
  await say("嗯？那這張牌不是給你的。心比牌誠實，再抽一張。", 400);
  const left = [0, 1, 2].filter((x) => !rejected.includes(x));
  if (left.length === 1) {
    set({ cardIdx: -1, busy: false });
    return pick(left[0]);
  }
  set({ phase: "pick", cardIdx: -1, busy: false });
}

async function acceptCard(k) {
  const c = S.cards.at(S.cardIdx);
  const tag = c.tag;
  set({ busy: true, wish: tag, answered: true, question: "" });
  await say(k === 1 ? "有一點，就是很多。" : "果然。牌不會騙人。", 700);
  await say(c.kind === "same" ? `你不缺「${tag}」，你缺的是一個懂你的同類。` : `你命中，缺了一點「${tag}」。`, 900);
  await say(`你的貴人，是${CARD[tag].need}。${CARD[tag].hope}`, 1200);
  const cands = pickCandidates(faceList(), tag);
  set({ cands, phase: "choose", chosen: -1 });
  await say("我這裡有三位，臉和名字都先不給你看。讀他寫的話，選一位吧。", 200);
  set({ busy: false });
}

async function choose(i) {
  const c = S.cands.at(i);
  if (!c || c.rejected) return;
  const left = S.cands.map((x, k) => ({ x, k })).filter((o) => !o.x.rejected && o.k !== i);
  const better = left.sort((a, b) => b.x.score - a.x.score)[0];
  if (!S.adviceUsed && better && better.x.score >= c.score + 1) {
    set({ busy: true, chosen: i, adviceUsed: true, advice: { from: i, to: better.k } });
    set({ phase: "advice" });
    await say(`嘖……其實我看第${num(better.k + 1)}位跟你更合。你還要堅持嗎？`, 200);
    set({ busy: false });
    return;
  }
  return toThrow(i);
}

async function advice(keep) {
  const i = keep ? S.advice.from : S.advice.to;
  set({ busy: true });
  await say(keep ? "好，有骨氣。那就看神明怎麼說。" : "聽媒婆的準沒錯。", 500);
  return toThrow(i);
}

async function toThrow(i) {
  set({ chosen: i, phase: "throw", res: null, resText: "", busy: true });
  await say("你選了他，但他選不選你，要問神明。", 600);
  await say("一片是你，一片是他。把手機往下甩，擲筊！", 200);
  set({ busy: false });
}

async function doThrow() {
  const c = S.cands.at(S.chosen);
  const res = throwBlocks(c, S.rejections);
  set({ busy: true, phase: "throwing", res: null, resText: "" });
  anim.throwAt = performance.now();
  anim.res = res;
  await sleep(1300);
  set({ res: { mine: res.mine } });
  await sleep(1500);
  set({ res });
  await sleep(500);
  if (res.holy) {
    set({ resText: "聖筊" });
    addHearts(MID, 96, 24, "#ff6fa8");
    await say("聖筊！成了！", 900);
    return reveal(c, res);
  }
  // 筊杯：聖筊＝一正一反（雙方都願意）；笑筊＝兩正（只有一方有意）；陰筊＝兩反（都不是彼此要的人）
  const label = res.mine ? "笑筊・你有意，他無心" : res.theirs ? "笑筊・他有意，你無心" : "陰筊";
  set({ resText: label });
  await say(rejectLine(c, S.wish, res), 1200);
  await say("別灰心，在場也許有更適合你的人。再選一次。", 400);
  c.rejected = true;
  set({ rejections: S.rejections + 1, phase: "choose", chosen: -1, res: null, resText: "", busy: false });
}

async function reveal(c, res) {
  const lines = reasons(faceList(), S.wish, c, res);
  set({
    phase: "reveal",
    match: { name: c.d.name, face: c.d.face, wish: c.d.wish, myWish: S.wish, star: CARD[S.wish].star, reasons: lines, same: c.same }
  });
  await say(`他是——${c.d.name}。`, 1200);
  for (const line of lines) await say(line, 1300);
  await say("其實不是我算得準，是你的心自己說的。", 1500);
  await say(`剪下紅線，帶著它去找${c.d.name}吧。`, 400);
  set({ busy: false });
}

// ───────── 鍵盤（工作人員） ─────────
addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "Enter" || e.key === "c" || e.key === "C") {
    e.preventDefault();
    run(closeAndReset);
  } else if (e.key === "d" || e.key === "D") document.body.classList.toggle("debug");
  else if (e.key === "f" || e.key === "F") document.documentElement.requestFullscreen?.();
  else if (e.key === "n" || e.key === "N") {
    if (!closing && !jumping) fakeStep() || toast("媒婆說話中，等一下再按");
  } else if (JUMP[e.key]) jumpTo(JUMP[e.key]);
});

// ───────── 測試用：假裝手機 ─────────
const ORDER = ["idle", "opening", "intro", "face", "seal", "read", "shuffle", "pick", "confirm", "choose", "advice", "throw", "throwing", "reveal"];
const JUMP = { 1: ["intro", "開場"], 2: ["face", "拼面相"], 3: ["shuffle", "洗牌"], 4: ["pick", "抽牌"], 5: ["confirm", "看牌提問"], 6: ["choose", "選人"], 7: ["throw", "擲筊"], 8: ["reveal", "揭曉"] };
const fake = (a, extra = {}) => onMessage({ type: "act", a, ...extra });

/** 替手機做目前這一幕的下一個動作。做了就回傳 true。 */
function fakeStep() {
  if (S.phase === "idle") return onMessage({ type: "hello" }), true;
  if (S.busy) return false;
  const ph = S.phase;
  if (ph === "intro" && S.ready) fake("start");
  else if (ph === "face") {
    const part = PARTS.at(S.part);
    const opts = FRAGMENTS.filter((f) => f.part === part.id);
    fake("place", { part: S.part, id: opts.at(Math.floor(Math.random() * opts.length)).id });
  } else if (ph === "seal") fake("seal");
  else if (ph === "shuffle") fake("shuffle", { d: 400 });
  else if (ph === "pick") fake("pick", { i: [0, 1, 2].find((i) => !S.cardRejected.includes(i)) });
  else if (ph === "confirm") fake("confirm", { k: 0 });
  else if (ph === "choose") fake("choose", { i: S.cands.findIndex((c) => !c.rejected) });
  else if (ph === "advice") fake("advice", { keep: true });
  else if (ph === "throw") fake("throw");
  else return false;
  return true;
}

let jumping = false;
async function jumpTo([target, label]) {
  if (jumping || closing) return;
  jumping = true;
  toast("快轉到：" + label);
  if (ORDER.indexOf(S.phase) >= ORDER.indexOf(target) || S.phase === "bye") reset();
  SPEED = 0.05;
  const until = Date.now() + 30000;
  while (S.phase !== target && Date.now() < until) {
    if (S.phase === "reveal") break;
    fakeStep();
    await new Promise((r) => setTimeout(r, 40));
  }
  // 停在那一幕：等媒婆把這幕的話用正常速度說完
  SPEED = 1;
  jumping = false;
  toast(label);
}

let toastT = 0;
function toast(text) {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("on"), 1600);
}

// 太久沒動作就自動收攤（揭曉之後不算）。
setInterval(() => {
  if (!["idle", "reveal", "bye"].includes(S.phase) && Date.now() - lastAct > 150000) run(closeAndReset);
  link?.send({ type: "state", s: publicState() });
}, 2000);

// ───────── QR ─────────
function phoneUrl() {
  const u = new URL("phone.html", location.href);
  u.searchParams.set("room", S.room);
  if (new URLSearchParams(location.search).has("local")) u.searchParams.set("local", "");
  return u.toString();
}

function drawQR() {
  const url = phoneUrl();
  $("roomCode").textContent = S.room;
  $("phoneLink").href = url;
  if (window.qrcode) {
    const qr = window.qrcode(0, "M");
    qr.addData(url);
    qr.make();
    $("qr").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }
}

// ───────── HTML 疊層 ─────────
function renderUI() {
  document.body.dataset.phase = S.phase;

  // 牌面
  if (S.cardIdx >= 0) {
    const tag = S.cards.at(S.cardIdx).tag;
    const card = CARD[tag];
    $("cardStar").textContent = card.star;
    $("cardFortune").textContent = card.fortune;
    $("cardNeed").textContent = card.need;
    $("cardHope").textContent = card.hope;
    $("cardFront").style.setProperty("--tag", TAG_COLOR[tag]);
    $("cardFront").classList.toggle("answered", !!S.answered);
  }

  // 候選人
  const showCands = ["choose", "advice", "throw", "throwing"].includes(S.phase);
  $("cands").hidden = !showCands;
  S.cands.forEach((c, i) => {
    const el = $("cand" + i);
    if (!el) return;
    el.querySelector(".poem").textContent = c.d.poem;
    el.querySelector(".intro").textContent = CAND_INTRO[c.kind] ?? CAND_INTRO.other;
    el.classList.toggle("rejected", !!c.rejected);
    el.classList.toggle("chosen", i === S.chosen);
  });
  $("cands").classList.toggle("focus", ["throw", "throwing"].includes(S.phase));

  // 擲筊
  $("blocks").hidden = S.phase !== "throwing" && S.phase !== "throw";
  $("resText").textContent = S.resText;
  $("resText").className = S.resText === "聖筊" ? "holy" : "";

  // 揭曉
  const m = S.match;
  $("reveal").hidden = !m || !["reveal", "bye"].includes(S.phase);
  if (m) {
    $("revealName").textContent = m.name;
    $("revealWish").textContent = `你想找：${m.myWish}　｜　他想找：${m.wish}`;
  }
  $("idle").hidden = S.phase !== "idle";
  $("debug").textContent = JSON.stringify(
    { phase: S.phase, room: S.room, wish: S.wish, face: faceList(), cands: S.cands.map((c) => ({ name: c.d.name, kind: c.kind, mine: c.mine, theirs: c.theirs, score: c.score, forced: !!c.forced })) },
    null,
    1
  );
}

// ───────── 畫面 ─────────
// 互動時：左邊 0～PLAY_X 是舞台，右邊 PLAY_X～W 是媒婆的攤位。
const PLAY_X = Math.round(art.W * PLAY_SPLIT); // 159
const MID = Math.round(PLAY_X / 2); // 左邊的中心 80
const FACE_AT = art.MIRROR.face;
const BLOCK_X = [MID - 34, MID + 34];
const CARD_X = [MID - 66, MID - 20, MID + 26];
const ROW_Y = [4, 50, 96];

function addHearts(x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    anim.hearts.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 1, color });
  }
}

function drawFaceAt(fc, f, x, y, t, opts) {
  fc.p.g.clearRect(0, 0, art.FACE_W, art.FACE_H);
  art.drawFace(fc.p, f, t, opts);
  g.drawImage(fc.c, Math.round(x), Math.round(y));
}

function regionCenter(part) {
  const r = art.REGION[part];
  return { x: FACE_AT.x + r.x + r.w / 2, y: FACE_AT.y + r.y + r.h / 2 };
}

/** 紅線：一端在水晶球座。拼面相時另一端綁在鏡中人的右手；其他時候從畫面下緣出去（接到電視外的真紅線）。 */
function drawString(t, bx, toMirror) {
  const x0 = bx - 12, y0 = art.boothReady() ? 95 : art.BOOTH.ballY + 22;
  const end = toMirror ? { x: art.MIRROR.wrist.x + 3, y: art.MIRROR.wrist.y + 1 } : { x: PLAY_X + 4, y: art.H };
  const ctrl = toMirror ? { x: (x0 + end.x) / 2, y: Math.max(y0, end.y) + 14 } : { x: x0 - 20, y: y0 + 30 };
  let prev = null;
  for (let i = 0; i <= 20; i += 1) {
    const u = i / 20;
    const sway = Math.sin(t * 2 + u * 6) * Math.sin(u * Math.PI);
    const x = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * ctrl.x + u * u * end.x;
    const y = (1 - u) ** 2 * y0 + 2 * (1 - u) * u * ctrl.y + u * u * end.y + sway;
    if (prev) {
      pen.line(prev[0], prev[1] + 1, x, y + 1, "#2a0a10");
      pen.line(prev[0], prev[1], x, y, "#ff3b54");
    }
    prev = [x, y];
  }
}

function frame(now) {
  const t = now / 1000;
  // 版面動畫
  lay.split += (lay.splitTo - lay.split) * 0.07;
  if (Math.abs(lay.splitTo - lay.split) < 0.001) lay.split = lay.splitTo;
  lay.curtain += Math.sign(lay.curtainTo - lay.curtain) * Math.min(Math.abs(lay.curtainTo - lay.curtain), lay.speed);
  const LX = Math.round(art.W * lay.split);
  document.body.classList.toggle("settled", lay.split === PLAY_SPLIT && lay.curtain === 1);

  // 全螢幕剪紅線
  if (anim.cutScene) {
    art.drawCutScene(pen, (now - anim.cutScene) / 1000, t);
    requestAnimationFrame(frame);
    return;
  }

  const ph = S.phase;
  const playing = lay.split === PLAY_SPLIT;
  art.drawBackdrop(pen, 0, LX, t);
  if (!playing) art.drawEmpty(pen, LX, art.W - LX);
  else {
    const spell = speech.talking || ph === "throwing" ? 1 : 0;
    // 抽牌時（洗牌、抽牌、看牌）：水晶球變成牌，雙手捧著
    const cardTo = ["shuffle", "pick", "confirm"].includes(ph) ? 1 : 0;
    lay.card += Math.sign(cardTo - lay.card) * Math.min(Math.abs(cardTo - lay.card), 1 / 75);
    if (art.boothReady()) {
      // 水晶球發光：平常大約每 11 秒一次；解面相、擲筊一開始就發光，之後每 5 秒一次
      const hot = ["read", "throwing"].includes(ph);
      if (hot && anim.flarePhase !== ph) anim.flareAt = t;
      anim.flarePhase = hot ? ph : "";
      if (t - (anim.flareAt ?? -99) > (hot ? 5 : 11)) anim.flareAt = t;
      art.drawBoothArt(pen, LX, t, { fx: t - anim.flareAt, spell, card: lay.card });
    } else {
      const glow = ["read", "shuffle", "throwing"].includes(ph) ? 1 : 0.55;
      art.drawBooth(pen, LX, art.W - LX, t, { glow: glow + 0.25 * Math.sin(t * 3), spell });
    }
  }
  pen.rect(LX, 0, 1, art.H, art.PAL.goldD);

  const mirrorPhase = ["opening", "intro", "face", "seal", "read"].includes(ph) && playing;
  if (playing && !mirrorPhase) drawString(t, LX + (art.W - LX) / 2, false);
  if (mirrorPhase) {
    art.drawMirror(pen, t);
    const hint = ph === "face" && S.part < PARTS.length ? PARTS.at(S.part).id : null;
    const top = topTags(faceList()).at(0);
    const glowIds = ph === "read" ? faceList().filter((id) => FRAGMENT[id].tag === top) : [];
    drawFaceAt(face, S.face, FACE_AT.x, FACE_AT.y, t, { hintPart: hint, glow: glowIds });
    art.drawFaceLeading(pen, FACE_AT.x, FACE_AT.y);
    art.drawMirrorHand(pen, t);
    drawString(t, LX + (art.W - LX) / 2, true);
    if (anim.fly) {
      const u = Math.min(1, (now - anim.fly.t0) / 700);
      const e = 1 - (1 - u) ** 3;
      const to = regionCenter(anim.fly.part);
      const x = MID + (to.x - MID) * e;
      const y = art.H + 20 + (to.y - art.H - 20) * e - Math.sin(u * Math.PI) * 18;
      const tile = art.fragmentTile(anim.fly.id, t, false);
      const s = 1 + Math.round((1 - e) * 1);
      g.drawImage(tile, Math.round(x - (tile.width * s) / 2), Math.round(y - (tile.height * s) / 2), tile.width * s, tile.height * s);
    }
    if (anim.flash) {
      const u = (now - anim.flash) / 600;
      if (u < 1) {
        g.globalAlpha = 1 - u;
        pen.rect(0, 0, PLAY_X, art.H, "#ffffff");
        g.globalAlpha = 1;
      }
    }
  } else if (ph === "shuffle") {
    anim.shuffle = Math.max(0, anim.shuffle - 0.01);
    anim.spin = (anim.spin ?? 0) + (0.4 + anim.shuffle * 6) / 60;
    for (let k = 0; k < 7; k += 1) {
      const a = anim.spin + (k * Math.PI * 2) / 7;
      art.drawCardBack(pen, MID - 20 + Math.cos(a) * (44 - S.shuffle * 16), 36 + Math.sin(a) * 18, t, false);
    }
    pen.rect(MID - 50, 126, 100, 3, "#2a2030");
    pen.rect(MID - 50, 126, Math.round(100 * S.shuffle), 3, art.PAL.gold);
  } else if (["pick", "confirm"].includes(ph)) {
    for (let i = 0; i < 3; i += 1) {
      const x = CARD_X.at(i), y = 44;
      if (i === S.cardIdx && anim.flip) {
        const u = Math.min(1, (now - anim.flip.t0) / 500);
        if (u < 0.5) {
          g.save();
          g.translate(x + 20, 0);
          g.scale(Math.max(0.05, Math.abs(Math.cos(u * Math.PI))), 1);
          art.drawCardBack(pen, -20, y, t, true);
          g.restore();
        }
        continue;
      }
      g.globalAlpha = S.cardRejected.includes(i) ? 0.3 : 1;
      art.drawCardBack(pen, x, y + Math.round(Math.sin(t * 2 + i)), t, false);
      g.globalAlpha = 1;
    }
    if (S.cardIdx >= 0 && anim.flip && now - anim.flip.t0 > 500) {
      const tag = S.cards.at(S.cardIdx).tag;
      art.drawCardFront(pen, 12, 8, 136, 128, TAG_COLOR[tag]);
      art.drawTrigram(pen, MID, 29, CARD[tag].lines);
    }
  } else if (["choose", "advice", "throw", "throwing"].includes(ph)) {
    const focus = ph === "throw" || ph === "throwing";
    S.cands.forEach((c, i) => {
      if (focus && i !== S.chosen) return;
      const y = focus ? ROW_Y.at(0) : ROW_Y.at(i);
      g.globalAlpha = c.rejected ? 0.35 : 1;
      art.drawPhotoFrame(pen, 3, y, 154, 44, i === S.chosen || (ph === "advice" && S.advice?.to === i));
      art.drawSilhouette(pen, 7, y + 3, t + i * 0.7);
      g.globalAlpha = 1;
    });
    if (focus) drawThrow(now, t);
  } else if (["reveal", "bye"].includes(ph) && S.match) {
    const his = Object.fromEntries(S.match.face.map((id) => [FRAGMENT[id].part, id]));
    drawFaceAt(face, S.face, MID - 62, 12, t, { glow: S.match.same });
    drawFaceAt(face2, his, MID + 14, 12, t, { glow: S.match.same });
    art.heart(pen, MID - 2, 36 + Math.round(Math.sin(t * 4)), "#ff4d6d");
  }

  // 前面那個 overlay 什麼時候可以出現
  const front = ["pick", "confirm"].includes(ph) && S.cardIdx >= 0 && anim.flip && now - anim.flip.t0 > 500;
  if ($("cardFront").hidden === front) $("cardFront").hidden = !front;

  // 全螢幕布幕（掃碼後先關再開）
  art.drawCurtain(pen, 0, art.W, lay.curtain, t);

  // 愛心粒子
  anim.hearts = anim.hearts.filter((h) => h.life > 0);
  for (const h of anim.hearts) {
    h.x += h.vx / 60; h.y += h.vy / 60; h.vy += 1.2; h.life -= 1 / 90;
    g.globalAlpha = Math.max(0, h.life);
    art.heart(pen, h.x, h.y, h.color);
  }
  g.globalAlpha = 1;
  requestAnimationFrame(frame);
}

function drawThrow(now, t) {
  const Y = 108;
  if (S.phase !== "throwing") {
    BLOCK_X.forEach((x, k) => art.drawBlock(pen, x, Y + Math.round(Math.sin(t * 3 + k) * 2), false, Math.sin(t * 2 + k) * 0.2));
    return;
  }
  const el = (now - anim.throwAt) / 1000;
  const drop = (start, x, yes) => {
    const u = Math.max(0, Math.min(1, (el - start) / 1.1));
    const bounce = u < 1 ? Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u) * 16 : 0;
    const y = u < 1 ? 82 + (Y - 82) * Math.min(1, u * 1.6) - bounce : Y;
    const landed = u >= 1;
    art.drawBlock(pen, x, y, landed ? yes : Math.floor(el * 12) % 2 === 0, landed ? 0 : el * 9);
  };
  const [fa, fb] = art.blockFaces(anim.res);
  drop(0, BLOCK_X.at(0), fa);
  if (el > 1.3) drop(1.3, BLOCK_X.at(1), fb);
}

// data-box="x,y,w,h"：用舞台的像素座標擺 HTML。
for (const el of document.querySelectorAll("[data-box]")) {
  const [x, y, w, h] = el.dataset.box.split(",").map(Number);
  Object.assign(el.style, { left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})`, width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` });
}

// ───────── 版面縮放 ─────────
function fit() {
  const wrap = $("wrap");
  const s = Math.min(innerWidth / art.W, innerHeight / art.H);
  wrap.style.width = Math.floor(art.W * s) + "px";
  wrap.style.height = Math.floor(art.H * s) + "px";
  document.documentElement.style.setProperty("--u", s + "px");
  document.documentElement.style.setProperty("--ww", Math.floor(art.W * s) + "px");
  // 視窗不是 16:9 時兩邊會有黑邊：QR 卡放在「看得到的左半邊」正中間
  const off = (innerWidth - art.W * s) / 2 / s;
  const box = $("idle");
  const w = 73, left = (Math.round(art.W * IDLE_SPLIT) - off - w) / 2;
  box.style.left = `calc(var(--u) * ${left})`;
}
addEventListener("resize", fit);
fit();
reset();
requestAnimationFrame(frame);
