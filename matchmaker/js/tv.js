/**
 * 電視端：媒婆舞台。整個體驗的流程都由這裡決定，手機只送出動作。
 *
 * 隱藏按鍵（給工作人員）：
 *   空白鍵（或 Enter）：播全螢幕剪紅線動畫，然後回到 QR code，換下一位觀眾
 *   D：顯示／隱藏除錯資訊　F：全螢幕　M：背景音樂靜音／取消
 *   Shift + R：清掉等待畫面上所有的紅線（配對紀錄）
 *   （背景音樂在第一次點畫面或按鍵時開始，瀏覽器規定的）
 *
 * 測試用快捷鍵（不用手機也能看每一幕）：
 *   N：替手機做下一個動作（一步一步看）
 *   1 開場　2 人生小畫面　3 洗牌　4 抽牌　5 看牌提問　6 選人　7 擲筊　8 揭曉
 *   （數字鍵會快轉到那一幕，然後停下來，用 N 或手機繼續）
 */
import { NODES, TOKENS, PRELUDE, CARD, TAG_COLOR, TRAIT_READ, TRAIT_WORD, CAND_INTRO, num } from "./data.js";
import { counts, topTags, dealCards, pickCandidates, throwBlocks, rejectLine, reasons } from "./match.js";
import { Pen } from "./pixel.js";
import * as art from "./art.js";
import { drawSoul, drawToken, soulAnchor, soulWrist } from "./soul.js";
import { drawScene, SCENE_W, SCENE_H } from "./scenes.js";
import { drawMirrorScene, anchorAt } from "./mirror.js";
import { drawIdle, recordMatch, clearMatches } from "./idle.js";
import { canvas } from "./pixel.js";
import { openLink, newRoom } from "./link.js";
import { toggleMute, blip, playSfx, duckMusic } from "./bgm.js";

const $ = (id) => document.getElementById(id);
const cv = $("stage");
const g = cv.getContext("2d");
g.imageSmoothingEnabled = false;
const pen = new Pen(g);
const sceneCv = canvas(SCENE_W, SCENE_H);
const scenePen = new Pen(sceneCv.getContext("2d"));
const ui = $("ui");

// ───────── 狀態 ─────────
let S;
let tok = 0;
let link = null;
let lastAct = 0;
const anim = { fly: null, flash: 0, flip: null, throwAt: 0, cut: 0, hearts: [], shuffle: 0 };
// 版面：split＝左邊佔的比例；curtain＝全螢幕布幕打開的程度（0 關、1 開）。
const IDLE_SPLIT = 0.34, PLAY_SPLIT = 0.62;
// full＝全螢幕媒婆拿鏡子（人生小畫面那一段）；dim＝畫面變暗的程度（出現時間軸時）
const lay = { split: IDLE_SPLIT, splitTo: IDLE_SPLIT, curtain: 1, curtainTo: 1, speed: 1 / 50, card: 0, full: false, dim: 0, dimTo: 0 };

function fresh() {
  return {
    phase: "idle",
    room: newRoom(),
    ready: false,
    busy: false,
    line: -1,
    node: 0,
    memStage: "",
    askStage: "",
    marks: [],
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

const faceList = () => S.marks;

function publicState() {
  return {
    phase: S.phase,
    room: S.room,
    ready: S.ready,
    busy: S.busy,
    line: S.line,
    tap: !!S.tap,
    prayed: !!S.prayed,
    wake: !!S.wake,
    node: S.node,
    memStage: S.memStage,
    askStage: S.askStage,
    marks: S.marks,
    shuffle: S.shuffle,
    cards: S.cards.map((c, i) => (i === S.cardIdx || S.cardRejected.includes(i) ? c : { hidden: true })),
    cardIdx: S.cardIdx,
    cardRejected: S.cardRejected,
    question: S.question,
    answered: S.answered,
    wish: S.wish,
    cands: S.cands.map((c, i) => ({ n: i + 1, nick: c.d.nick ?? "", poem: c.d.poem, intro: CAND_INTRO[c.kind] ?? CAND_INTRO.other, rejected: !!c.rejected })),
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
/**
 * 媒婆說一句話：一個字一個字打出來。
 * tap＝true（預設）：打完之後停住，一定要等觀眾點一下手機才說下一句（打字中點一下＝直接顯示整句）。
 *   不會自己往下跑。快轉測試（數字鍵）時不等；工作人員可以按 N 代替點手機。
 * tap＝false：說完停 hold 毫秒就繼續（用在觀眾正在操作時的提示）。
 */
async function say(text, hold = 1400, { tap = true } = {}) {
  const t = tok;
  const id = ++sayId;
  speech.text = text;
  speech.shown = 0;
  speech.talking = true;
  speech.skip = false;
  const waitTap = tap && SPEED === 1;
  if (waitTap !== !!S.tap) set({ tap: waitTap });
  renderSpeech();
  while (speech.shown < text.length) {
    await sleep(80, t);
    if (id !== sayId) throw new Error("cancelled"); // 被下一句打斷，這段流程就停在這裡
    if (speech.skip) speech.shown = text.length;
    else {
      speech.shown += 1;
      blip(text[speech.shown - 1]); // 每打出一個字嗶一聲
    }
    renderSpeech();
  }
  speech.talking = false;
  if (!waitTap) {
    await sleep(hold, t);
    if (id !== sayId) throw new Error("cancelled");
    return;
  }
  document.body.classList.add("waittap");
  // 一定要等觀眾點手機才往下（不會自己跳）
  await new Promise((res) => {
    speech.next = res;
  });
  speech.next = null;
  document.body.classList.remove("waittap");
  if (id !== sayId || t !== tok) throw new Error("cancelled");
  set({ tap: false });
}

/** 觀眾點了一下手機：打字中就整句顯示，打完了就下一句。 */
function tapNext() {
  if (speech.talking) speech.skip = true;
  else speech.next?.();
}

function renderSpeech() {
  $("lineText").textContent = speech.text.slice(0, speech.shown);
}

// ───────── 流程 ─────────
function reset() {
  tok += 1;
  link?.close();
  S = fresh();
  Object.assign(anim, { fly: null, flash: 0, flip: null, throwAt: 0, cut: 0, hearts: [], shuffle: 0, hitAt: -99 });
  Object.assign(lay, { split: IDLE_SPLIT, splitTo: IDLE_SPLIT, curtain: 1, curtainTo: 1, full: false, dim: 0, dimTo: 0 });
  anim.tl = null;
  anim.cutScene = 0;
  document.body.classList.remove("cutscene");
  link = openLink(S.room, "tv", onMessage, (st) => ($("netState").textContent = st));
  drawQR();
  speech.text = "";
  speech.shown = 0;
  speech.next = null;
  document.body.classList.remove("waittap");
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
    playSfx("scissors", 0.9); // 剪刀飛進來「鏘」→ 1.4 秒剪斷「喀嚓、ㄑㄧㄤ」
    await sleep(1450, t);
    duckMusic(true); // 剪斷之後，背景音樂收到很小聲
    await sleep(2050, t);
  } catch {}
  closing = false;
  duckMusic(false, 3);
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
    if (S.phase === "idle") run(prelude);
    return;
  }
  if (msg.type !== "act") return;
  lastAct = Date.now();
  const a = msg.a;
  // 導入文字：手機唸到第幾句，電視就顯示第幾句
  if (a === "line" && S.phase === "prelude") return set({ line: Number(msg.i) });
  if (a === "next") return tapNext();
  if (S.busy) return;
  // 觀眾按了「閉上雙眼」：等工作人員看他默念完，按 Z 才開始
  if (a === "pray" && S.phase === "prelude") set({ prayed: true });
  else if (a === "memory" && S.phase === "memory" && S.memStage === "choose" && Number(msg.node) === S.node) run(() => place(Number(msg.opt)));
  else if (a === "shuffle" && S.phase === "shuffle") shuffle(msg.d);
  else if (a === "pick" && S.phase === "pick") run(() => pick(msg.i));
  else if (a === "confirm" && S.phase === "confirm" && S.askStage === "choose") run(() => confirm(Number(msg.k)));
  else if (a === "choose" && S.phase === "choose") run(() => choose(msg.i));
  else if (a === "advice" && S.phase === "advice") run(() => advice(msg.keep));
  else if (a === "throw" && S.phase === "throw") run(doThrow);
}

/** 掃碼之後：電視變黑、布幕關上，等手機唸完導入、觀眾拜完。 */
async function prelude() {
  lastAct = Date.now();
  set({ phase: "prelude", line: 0, busy: false, prayed: false, wake: false });
  Object.assign(lay, { split: PLAY_SPLIT, splitTo: PLAY_SPLIT, curtain: 0, curtainTo: 0, full: true });
}

/** 工作人員按 Z：手機震一下叫觀眾睜眼，留一點睜眼的時間，再拉開布幕。 */
let waking = false;
async function wake() {
  if (S.phase !== "prelude" || waking) return;
  waking = true;
  set({ wake: true }); // 手機收到就震動一下、畫面寫「睜開眼睛」
  $("preText").innerHTML = "睜開眼睛吧。";
  $("preText").style.animation = "none";
  void $("preText").offsetWidth;
  $("preText").style.animation = "";
  try {
    await sleep(2600);
  } catch {}
  waking = false;
  if (S.phase === "prelude") run(opening);
}

/** 默念完了：布幕拉開，媒婆拿著鏡子開口。 */
async function opening(t) {
  set({ phase: "opening", busy: true, wake: false });
  Object.assign(lay, { full: true, curtainTo: 1, speed: 1 / 85 });
  await sleep(1900);
  set({ phase: "intro" });
  await say("嗯……生得真好看。", 900);
  await say("可惜呀，皮相是最會騙人的東西。", 800);
  await say("心，卻不會。", 900);
  await say("一個人走過什麼路，都會悄悄刻在他心中的面相上。", 1000);
  await say("讓我替你，往回看一看。", 800);
  cancelled(t);
  return nodeIntro(0);
}

/**
 * 每一個人生節點：
 *   畫面變暗 → 前面壓上時間軸、三張小畫面降下來 → 媒婆提問
 *   → 三張小畫面往下滑（滑進觀眾的手機）、畫面恢復清楚 → 等觀眾選
 */
async function nodeIntro(n) {
  set({ phase: "memory", node: n, memStage: "timeline", busy: true });
  anim.tl = { t0: performance.now(), out: 0 };
  lay.dimTo = 0.72;
  await sleep(1100);
  await say(NODES[n].ask, 700);
  anim.tl.out = performance.now();
  lay.dimTo = 0;
  await sleep(800);
  anim.tl = null;
  set({ memStage: "choose", busy: false });
  say("在手機上選一段，往上滑，交給我。", 300, { tap: false }).catch(() => {});
}

/** 觀眾選了一段經歷：小畫面飛上來，變成信物，打進鏡子裡的人影。 */
async function place(opt) {
  const node = NODES.at(S.node);
  const o = node?.opts[opt];
  if (!o) return;
  set({ busy: true, memStage: "effect" });
  anim.fly = { scene: o.id, token: o.token, t0: performance.now() };
  await sleep(1000);
  anim.fly = null;
  // 小畫面碎掉的那一刻，鏡子裡開始播這個經歷的效果（刀刺進來、鎖鏈纏上去……）
  anim.hitAt = performance.now() / 1000;
  set({ marks: [...S.marks, o.token] });
  await sleep(1800);
  await say(o.line, 1300);
  if (S.marks.length >= NODES.length) return read();
  return nodeIntro(S.node + 1);
}

async function read() {
  set({ busy: true, phase: "read", memStage: "" });
  anim.flash = performance.now();
  await sleep(700);
  const f = faceList();
  await say("嗯……我看清楚了。", 1000);
  const [a] = topTags(f);
  await say(TRAIT_READ[a], 1200);
  // 布幕關上，換成左右兩邊的版面（媒婆回到水晶球後面），再拉開
  Object.assign(lay, { curtainTo: 0, speed: 1 / 40 });
  await sleep(1100);
  Object.assign(lay, { full: false, split: PLAY_SPLIT, splitTo: PLAY_SPLIT });
  speech.text = "";
  renderSpeech();
  set({ phase: "shuffle", shuffle: 0, busy: true });
  Object.assign(lay, { curtainTo: 1, speed: 1 / 60 });
  await sleep(1300);
  set({ busy: false });
  await say("面相看完了，接下來讓雷諾曼的牌說說話。握緊手機，用力搖一搖，把牌洗開。", 300, { tap: false });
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
  await say("好，三十六張牌都記住你了。", 800);
  set({ cards: dealCards(faceList()), cardIdx: -1, cardRejected: [], phase: "pick", busy: false });
  shuffleDone = false;
  await say("我替你攤開三張。憑感覺，抽一張。別想，手會比腦袋誠實。", 300, { tap: false });
}

async function pick(i) {
  if (i < 0 || i > 2 || S.cardRejected.includes(i)) return;
  set({ busy: true, cardIdx: i, answered: false, question: "" });
  anim.flip = { i, t0: performance.now() };
  await sleep(800);
  const c = S.cards.at(i);
  const card = CARD[c.tag];
  await say(`第${num(card.no)}號牌，${card.name}。${card.meaning.replace(/・/g, "、")}。`, 900);
  await say(card.fortune, 900);
  const q = card.ask[c.kind];
  if (S.cardRejected.length >= 2) {
    await say("只剩這一張了……牌不會騙人。" + q.replace(/？$/, "。"), 900);
    return acceptCard(0);
  }
  // 跟人生小畫面一樣：畫面變暗、三個回答先出現在電視上，媒婆問完、點一下，回答才往下滑到手機
  set({ phase: "confirm", question: q, askStage: "tv" });
  await say(q, 600);
  set({ askStage: "out" });
  await sleep(650);
  set({ askStage: "choose", busy: false });
}

/** 回答媒婆的問題：0 被說中了、1 有一點、2 完全不是（換一張）。 */
async function confirm(k) {
  if (k === 0 || k === 1) return acceptCard(k);
  const rejected = [...S.cardRejected, S.cardIdx];
  set({ busy: true, cardRejected: rejected, question: "", askStage: "" });
  await say("哦？那這張不屬於你。心比牌誠實，再抽一次。", 400);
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
  set({ busy: true, wish: tag, answered: true, question: "", askStage: "" });
  await say(k === 1 ? "有一點，就是很多了。" : "嗯，我就知道。", 700);
  await say(c.kind === "same" ? `你身上的${TRAIT_WORD[tag]}夠多了，你缺的，是一個懂這份${TRAIT_WORD[tag]}的人。` : `你命裡，缺一點${TRAIT_WORD[tag]}。`, 900);
  await say(`你的貴人，是${CARD[tag].need}。${CARD[tag].hope}`, 1200);
  const cands = pickCandidates(faceList(), tag);
  set({ cands, phase: "choose", chosen: -1 });
  await say("我這裡有三個人，臉和名字先不給你看。讀讀他們留下的話，跟著心走。", 200, { tap: false });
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
    await say(`嘖……我看，第${num(better.k + 1)}位跟你的緣分更深。你還是要他嗎？`, 200, { tap: false });
    set({ busy: false });
    return;
  }
  return toThrow(i);
}

async function advice(keep) {
  const i = keep ? S.advice.from : S.advice.to;
  set({ busy: true });
  await say(keep ? `好，有主見。那就還是第${num(i + 1)}位，交給神明。` : `聽我的，換成第${num(i + 1)}位，不會錯。`, 500);
  return toThrow(i);
}

async function toThrow(i) {
  set({ chosen: i, phase: "throw", res: null, resText: "", busy: true });
  await say(`你選了第${num(i + 1)}位。可他選不選你，得問過神明。`, 600);
  await say("一片是你，一片是他。握緊手機，往上一甩。", 200, { tap: false });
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
    await say("聖筊……神明點頭了。", 900);
    return reveal(c, res);
  }
  // 筊杯：聖筊＝一正一反（雙方都願意）；笑筊＝兩正（只有一方有意）；陰筊＝兩反（都不是彼此要的人）
  const label = res.mine ? "笑筊・你有意，他無心" : res.theirs ? "笑筊・他有意，你無心" : "陰筊";
  set({ resText: label });
  await say(rejectLine(c, S.wish, res), 1200);
  await say("別急，緣分有時候要繞一點路。再選一次。", 400, { tap: false });
  c.rejected = true;
  set({ rejections: S.rejections + 1, phase: "choose", chosen: -1, res: null, resText: "", busy: false });
}

async function reveal(c, res) {
  const lines = reasons(faceList(), S.wish, c, res);
  set({
    phase: "reveal",
    match: { name: c.d.name, marks: c.d.marks, wish: c.d.wish, myWish: S.wish, star: CARD[S.wish].star, reasons: lines, same: c.same }
  });
  recordMatch(c.d.id); // 等待畫面上多一條紅線
  // 配對成功後媒婆自己講完，不用再點；講完停在這裡，等組員按空白鍵剪紅線才回 QR code
  // 先講是第幾位，再揭曉名字：第幾位是排的順序，跟「組員一二三」不是同一個號碼
  await say(`是他了——第${num(S.chosen + 1)}位，就是${c.d.name}。`, 1800, { tap: false });
  for (const line of lines) await say(line, 1500 + line.length * 90, { tap: false });
  await say(`去吧。讓${c.d.name}親手替你剪下這條紅線。`, 400, { tap: false });
  set({ busy: false });
}

// ───────── 鍵盤（工作人員） ─────────
addEventListener("keydown", (e) => {
  if (e.key === " " || e.key === "Enter" || e.key === "c" || e.key === "C") {
    e.preventDefault();
    run(closeAndReset);
  } else if (e.key === "d" || e.key === "D") document.body.classList.toggle("debug");
  else if (e.key === "f" || e.key === "F") document.documentElement.requestFullscreen?.();
  else if (e.key === "m" || e.key === "M") toast(toggleMute() ? "音樂：靜音" : "音樂：開");
  else if (e.key === "R" && e.shiftKey) {
    clearMatches();
    toast("紅線紀錄清掉了");
  }
  else if (e.key === "z" || e.key === "Z") {
    if (S.phase !== "prelude") toast("現在不是默念的時候");
    else {
      if (!S.prayed) toast("觀眾還沒按「閉上雙眼」，先開始了（iPhone 可能搖不了手機）");
      wake();
    }
  } else if (e.key === "n" || e.key === "N") {
    if (!closing && !jumping) fakeStep() || toast("媒婆說話中，等一下再按");
  } else if (JUMP[e.key]) jumpTo(JUMP[e.key]);
});

// ───────── 測試用：假裝手機 ─────────
const ORDER = ["idle", "prelude", "opening", "intro", "memory", "read", "shuffle", "pick", "confirm", "choose", "advice", "throw", "throwing", "reveal"];
const JUMP = { 1: ["intro", "開場"], 2: ["memory", "人生小畫面"], 3: ["shuffle", "洗牌"], 4: ["pick", "抽牌"], 5: ["confirm", "看牌提問"], 6: ["choose", "選人"], 7: ["throw", "擲筊"], 8: ["reveal", "揭曉"] };
const fake = (a, extra = {}) => onMessage({ type: "act", a, ...extra });

/** 替手機做目前這一幕的下一個動作。做了就回傳 true。 */
function fakeStep() {
  if (S.phase === "idle") return onMessage({ type: "hello" }), true;
  if (S.tap) return tapNext(), true;
  if (S.busy) return false;
  const ph = S.phase;
  if (ph === "prelude") return S.prayed ? (wake(), true) : (fake("pray"), true);
  else if (ph === "memory" && S.memStage === "choose") fake("memory", { node: S.node, opt: Math.floor(Math.random() * 3) });
  else if (ph === "memory") return false;
  else if (ph === "shuffle") fake("shuffle", { d: 400 });
  else if (ph === "pick") fake("pick", { i: [0, 1, 2].find((i) => !S.cardRejected.includes(i)) });
  else if (ph === "confirm" && S.askStage === "choose") fake("confirm", { k: 0 });
  else if (ph === "confirm") return false;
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

// 定時把狀態再送一次給手機（劇情不會因為沒動作就自己收攤，要工作人員按空白鍵）
setInterval(() => {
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
let shownLine = -2;
function renderUI() {
  document.body.dataset.phase = S.phase;

  // 導入文字
  if (S.phase === "prelude" && S.line !== shownLine) {
    shownLine = S.line;
    const el = $("preText");
    el.innerHTML = (PRELUDE[S.line] ?? "").replace("一線", '<span class="red">一線</span>');
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }
  if (S.phase !== "prelude") shownLine = -2;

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

  // 準不準的三個回答：先在電視上出現，問完才滑到手機
  document.body.dataset.ask = S.phase === "confirm" ? S.askStage || "" : "";

  // 候選人
  const showCands = ["choose", "advice", "throw", "throwing"].includes(S.phase);
  $("cands").hidden = !showCands;
  S.cands.forEach((c, i) => {
    const el = $("cand" + i);
    if (!el) return;
    el.querySelector(".poem").textContent = c.d.poem;
    el.querySelector(".nick").textContent = c.d.nick ?? "";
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
const BLOCK_X = [MID - 26, MID + 26];
const CARD_X = [MID - 66, MID - 20, MID + 26];
const ROW_Y = [4, 50, 96];

function addHearts(x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    anim.hearts.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 1, color });
  }
}

// 時間軸：三個節點的位置
const TL_Y = 100, TL_X = [64, 128, 192];
const CARD_XS = [14, 92, 170], CARD_Y = 30;

/** 全螢幕：媒婆拿鏡子 ＋（需要時）變暗、時間軸、三張小畫面、飛進鏡子的經歷。 */
function drawFull(now, t) {
  const glow = S.phase === "read" && anim.flash ? Math.max(0, 1 - (now - anim.flash) / 1500) : 0;
  drawMirrorScene(pen, t, { marks: S.marks, hitAt: anim.hitAt, glow });
  if (lay.dim > 0) {
    g.globalAlpha = lay.dim;
    pen.rect(0, 0, art.W, art.H, "#05030a");
    g.globalAlpha = 1;
  }
  if (anim.tl) drawTimeline(now, t);
  if (anim.fly) drawFly((now - anim.fly.t0) / 1000, t);
}

function drawTimeline(now, t) {
  const el = (now - anim.tl.t0) / 1000;
  const out = anim.tl.out ? (now - anim.tl.out) / 1000 : 0;
  const a = Math.min(1, el / 0.5) * (out ? Math.max(0, 1 - out / 0.5) : 1);
  // 時間軸：一條金線、三個節點
  g.globalAlpha = a;
  pen.rect(TL_X[0] - 20, TL_Y, TL_X[2] - TL_X[0] + 40, 1, "#c99a14");
  TL_X.forEach((x, i) => {
    const cur = i === S.node, done = i < S.node;
    pen.disc(x, TL_Y, 4, "#2a1606");
    pen.disc(x, TL_Y, 3, cur ? (Math.floor(t * 3) % 2 ? "#ff3b54" : "#ff7a84") : done ? "#d8a32e" : "#3a2a40");
    if (done) drawToken(pen, S.marks[i], x, TL_Y - 10, t, 1);
    if (cur) pen.rect(x - 1, TL_Y - 8, 3, 2, "#ff3b54");
  });
  g.globalAlpha = 1;
  // 三張小畫面：一張一張降下來；提問完往下滑出畫面（滑進手機）
  const node = NODES.at(S.node);
  node?.opts.forEach((o, i) => {
    const u = Math.min(1, Math.max(0, (el - 0.15 - i * 0.15) / 0.5));
    const e = 1 - (1 - u) ** 3;
    let y = -50 + (CARD_Y + 50) * e;
    if (out) {
      const v = Math.min(1, Math.max(0, (out - i * 0.08) / 0.55));
      y += v * v * 130;
    }
    drawScene(scenePen, o.id, t + i * 0.37);
    pen.rect(CARD_XS[i] - 2, y - 2, SCENE_W + 4, SCENE_H + 4, "#fff6e0");
    pen.rect(CARD_XS[i] - 1, y - 1, SCENE_W + 2, SCENE_H + 2, "#2a1606");
    g.drawImage(sceneCv, CARD_XS[i], Math.round(y));
  });
}

/**
 * 經歷飛進鏡子：
 *   0～0.7 秒：小畫面從畫面下面浮上來、停在鏡子前
 *   0.7～1.0 秒：小畫面縮小、碎掉，變成信物
 *   1.0～1.6 秒：信物飛過去，插進／停在鏡中人影身上
 */
function drawFly(el, t) {
  const { scene, token } = anim.fly;
  const cx = 128, cy = 62;
  if (el < 1) {
    const u = Math.min(1, el / 0.7);
    const e = 1 - (1 - u) ** 3;
    const y = art.H + 30 + (cy - art.H - 30) * e;
    const k = el < 0.7 ? 1.2 : 1.2 * (1 - (el - 0.7) / 0.3);
    drawScene(scenePen, scene, t);
    const w = Math.max(1, Math.round(SCENE_W * k)), h = Math.max(1, Math.round(SCENE_H * k));
    pen.rect(cx - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, "#fff6e0");
    g.drawImage(sceneCv, Math.round(cx - w / 2), Math.round(y - h / 2), w, h);
    if (el > 0.7) {
      const v = (el - 0.7) / 0.3;
      for (let i = 0; i < 14; i += 1) {
        const a = i * 2.4;
        pen.rect(cx + Math.cos(a) * v * 30, cy + Math.sin(a) * v * 20, 2, 2, ["#ffd84a", "#ff4fd0", "#38e0ff"][i % 3]);
      }
    }
    return;
  }
  const u = Math.min(1, (el - 1) / 0.6);
  const e = u * u;
  const to = anchorAt(token, t);
  const x = cx + (to.x - cx) * e;
  const y = cy + (to.y - cy) * e - Math.sin(u * Math.PI) * 10;
  drawToken(pen, token, x, y, t, 3 - u * 2);
}

/** 紅線：一端在水晶球座。人影出現時另一端綁在人影的右手；其他時候從畫面下緣出去（接到電視外的真紅線）。 */
function drawString(t, bx, toMirror) {
  const x0 = bx - 12, y0 = art.boothReady() ? 95 : art.BOOTH.ballY + 22;
  const end = { x: PLAY_X + 4, y: art.H };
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
  document.body.classList.toggle("settled", (lay.full || lay.split === PLAY_SPLIT) && lay.curtain === 1);
  document.body.classList.toggle("full", lay.full);
  lay.dim += Math.sign(lay.dimTo - lay.dim) * Math.min(Math.abs(lay.dimTo - lay.dim), 1 / 30);
  document.body.classList.toggle("tl", !!anim.tl && !anim.tl.out && lay.dim > 0.4);
  document.querySelectorAll("#tl b").forEach((b, i) => (b.style.color = i === S.node ? "#ff7a84" : i < S.node ? "#ffd27a" : "#6a5a50"));

  // 等待畫面：人群、三位組員輪流亮起、紅線
  if (S.phase === "idle" && !anim.cutScene) {
    const r = drawIdle(g, t);
    const el = $("idleCount");
    if (r) {
      el.textContent = r.count ? `已牽起 ${r.count} 條紅線` : "還在等第一條紅線";
      el.style.left = `calc(var(--u) * ${r.x - 30})`;
      el.style.top = `calc(var(--u) * ${r.y - 9})`;
      el.style.opacity = r.on;
    }
    requestAnimationFrame(frame);
    return;
  }

  // 全螢幕剪紅線
  if (anim.cutScene) {
    art.drawCutScene(pen, (now - anim.cutScene) / 1000, t);
    requestAnimationFrame(frame);
    return;
  }

  const ph = S.phase;
  const playing = lay.split === PLAY_SPLIT;
  if (!lay.full) art.drawBackdrop(pen, 0, LX, t);
  if (lay.full) {
    // 全螢幕：不畫左右兩邊
  } else if (!playing) art.drawEmpty(pen, LX, art.W - LX);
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
  if (!lay.full) pen.rect(LX, 0, 1, art.H, art.PAL.goldD);

  // 掃碼後的導入：整個畫面先黑掉
  if (ph === "prelude") {
    pen.rect(0, 0, art.W, art.H, "#000000");
    requestAnimationFrame(frame);
    return;
  }

  if (lay.full) {
    drawFull(now, t);
  } else if (playing) drawString(t, LX + (art.W - LX) / 2, false);
  if (lay.full) {
    // 全螢幕畫面已經畫完
  } else if (ph === "shuffle") {
    anim.shuffle = Math.max(0, anim.shuffle - 0.01);
    anim.spin = (anim.spin ?? 0) + (0.4 + anim.shuffle * 6) / 60;
    for (let k = 0; k < 7; k += 1) {
      const a = anim.spin + (k * Math.PI * 2) / 7;
      art.drawCardBack(pen, MID - 20 + Math.cos(a) * (44 - S.shuffle * 16), 36 + Math.sin(a) * 18, t, false);
    }
    // 半透明的手：跟著觀眾搖手機，在牌上繞圈圈攪牌（搖得越用力，繞得越快、越大圈）
    const ha = anim.spin * 1.6;
    const hr = 10 + anim.shuffle * 18;
    g.globalAlpha = 0.32 + anim.shuffle * 0.3;
    g.drawImage(handSprite(), Math.round(MID - 20 + Math.cos(ha) * hr - 12), Math.round(44 + Math.sin(ha) * hr * 0.55 - 14));
    g.globalAlpha = 1;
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
      art.drawLenormand(pen, MID, 34, CARD[tag].icon);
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
    drawSoul(g, MID - 40, 70, t, S.marks, { s: 0.6, metal: true, rim: "#8a2ab0" });
    drawSoul(g, MID + 40, 70, t + 1.3, S.match.marks, { s: 0.6, metal: true, rim: "#8a2ab0" });
    art.heart(pen, MID - 2, 40 + Math.round(Math.sin(t * 4)), "#ff4d6d");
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

/** 洗牌時那隻半透明的手（手背朝上、手指往前攪），先畫在小畫布上，整隻一起變透明才不會疊出深淺。 */
let handCv = null;
function handSprite() {
  if (handCv) return handCv;
  handCv = document.createElement("canvas");
  handCv.width = 26;
  handCv.height = 30;
  const hp = new Pen(handCv.getContext("2d"));
  const OUT = "#7a5a66", SKIN = "#f6e2d4", SH = "#d9b8ac";
  const shape = (c, o) => {
    hp.rect(9 - o, 18 - o, 8 + o * 2, 12 + o, c); // 手腕
    hp.oval(13, 15, 7 + o, 6 + o, c); // 手掌
    [[6, 2], [9, 0], [12, 0], [15, 1]].forEach(([x, y]) => hp.rect(x - o, 4 + y - o, 3 + o * 2, 10 + o, c)); // 四根手指
    hp.rect(18 - o, 12 - o, 5 + o * 2, 3 + o * 2, c); // 大拇指
  };
  shape(OUT, 1);
  shape(SKIN, 0);
  hp.rect(9, 12, 9, 1, SH); // 指節的影子
  hp.rect(10, 21, 6, 1, SH);
  return handCv;
}

/** 地板：往畫面深處延伸的廟埕地磚，讓筊有「丟到遠處」的感覺。 */
const HORIZON = 62, VP = { x: MID, y: 40 };
function drawFloor() {
  // 只畫在左半邊：格線不准壓到右邊的媒婆
  g.save();
  g.beginPath();
  g.rect(0, 0, PLAY_X, art.H);
  g.clip();
  for (let y = HORIZON; y < art.H; y += 1) pen.rect(0, y, PLAY_X, 1, y % 2 ? "#2a1020" : "#2c1122");
  g.globalAlpha = 0.45; // 格線淡淡的就好
  for (let i = 0; i < 9; i += 1) {
    const y = HORIZON + Math.round(((i + 1) / 9) ** 2 * (art.H - HORIZON));
    pen.rect(0, y, PLAY_X, 1, "#4a1c30");
  }
  for (let i = -6; i <= 6; i += 1) pen.line(VP.x + i * 6, HORIZON, VP.x + i * 40, art.H, "#4a1c30");
  pen.rect(0, HORIZON, PLAY_X, 1, "#6a2a40");
  g.restore();
}

function blockAt(x, y, yes, angle, sc) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(sc, sc);
  art.drawBlock(pen, 0, 0, yes, angle);
  g.restore();
}

const LAND_Y = 100;
function drawThrow(now, t) {
  drawFloor();
  if (S.phase !== "throwing") {
    // 筊還在你手上：很靠近鏡頭、很大。媒婆還在說話（還不能丟）時先淡淡的，能丟了才亮起來
    const want = S.busy ? 0.35 : 1;
    anim.blockA = (anim.blockA ?? want) + (want - (anim.blockA ?? want)) * 0.08;
    g.globalAlpha = anim.blockA;
    BLOCK_X.forEach((x, k) => blockAt(MID + (k ? 20 : -20), 128 + Math.round(Math.sin(t * 3 + k) * 2), k === 0, Math.sin(t * 2 + k) * 0.2, 2));
    g.globalAlpha = 1;
    return;
  }
  const el = (now - anim.throwAt) / 1000;
  const toss = (start, k, yes) => {
    const u = (el - start) / 1.0;
    if (u < 0) return;
    const x0 = MID + (k ? 16 : -16), xL = BLOCK_X.at(k);
    if (u < 1) {
      // 從鏡頭前面往裡面丟：越飛越小，劃一道弧線
      const x = x0 + (xL - x0) * u;
      const y = 135 + (LAND_Y - 135) * u - Math.sin(u * Math.PI) * 60;
      const sc = 2.6 - 1.6 * u ** 0.6;
      blockAt(x, y, Math.floor(el * 12) % 2 === 0, u * 14, sc);
      return;
    }
    // 落地，彈兩下
    const v = u - 1;
    const hop = v < 0.25 ? Math.sin((v / 0.25) * Math.PI) * 5 : v < 0.4 ? Math.sin(((v - 0.25) / 0.15) * Math.PI) * 2 : 0;
    pen.oval(xL, LAND_Y + 3, 9, 2, "#1a0810");
    blockAt(xL, LAND_Y - hop, v < 0.4 ? Math.floor(v * 20) % 2 === 0 : yes, v < 0.4 ? v * 6 : 0, 1);
  };
  const [fa, fb] = art.blockFaces(anim.res);
  toss(0, 0, fa);
  toss(1.3, 1, fb);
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
}
addEventListener("resize", fit);
fit();
reset();
requestAnimationFrame(frame);
