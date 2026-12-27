/**
 * 電視端：媒婆舞台。整個體驗的流程都由這裡決定，手機只送出動作。
 *
 * 隱藏按鍵（給工作人員）：
 *   C 或 Enter：剪紅線（揭曉之後按）
 *   空白鍵：重來，換下一位觀眾
 *   D：顯示／隱藏除錯資訊　F：全螢幕
 */
import { PARTS, FRAGMENT, CARD, TAG_COLOR, TRAIT_WORD, TRAIT_READ, CAND_INTRO, num } from "./data.js";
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
    wish: S.wish,
    cands: S.cands.map((c, i) => ({ n: i + 1, face: c.d.face, poem: c.d.poem, intro: CAND_INTRO[c.kind] ?? CAND_INTRO.other, rejected: !!c.rejected })),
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
const sleep = (ms, t = tok) =>
  new Promise((res, rej) => setTimeout(() => (t === tok ? res() : rej(new Error("cancelled"))), ms));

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
  link = openLink(S.room, "tv", onMessage, (st) => ($("netState").textContent = st));
  drawQR();
  speech.text = "";
  speech.shown = 0;
  renderSpeech();
  push();
  idleTalk();
}

async function idleTalk() {
  const t = tok;
  try {
    await sleep(600, t);
    await say("下一位有緣人，請進。綁好紅線，用手機掃一下。", 999999);
  } catch {}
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
  else if (a === "confirm" && S.phase === "confirm") run(() => confirm(msg.ok));
  else if (a === "choose" && S.phase === "choose") run(() => choose(msg.i));
  else if (a === "advice" && S.phase === "advice") run(() => advice(msg.keep));
  else if (a === "throw" && S.phase === "throw") run(doThrow);
}

async function intro(t) {
  lastAct = Date.now();
  set({ phase: "intro", ready: false, busy: true });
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
  addHearts(250, 90, 4, TAG_COLOR[frag.tag]);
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
  set({ busy: true, cardIdx: i });
  anim.flip = { i, t0: performance.now() };
  await sleep(800);
  const card = CARD[S.cards.at(i).tag];
  await say(`${card.star}。${card.fortune}`, 1000);
  await say(`你需要的貴人，是${card.need}。`, 900);
  if (S.cardRejected.length >= 2) {
    await say("這是最後一張了。牌不會再騙你。", 800);
    return acceptCard();
  }
  set({ phase: "confirm", busy: false });
  await say("準不準？", 200);
}

async function confirm(ok) {
  if (ok) return acceptCard();
  const rejected = [...S.cardRejected, S.cardIdx];
  set({ busy: true, cardRejected: rejected });
  await say("那換一張吧。心比牌誠實。", 400);
  const left = [0, 1, 2].filter((k) => !rejected.includes(k));
  if (left.length === 1) {
    set({ cardIdx: -1, busy: false });
    return pick(left[0]);
  }
  set({ phase: "pick", cardIdx: -1, busy: false });
}

async function acceptCard() {
  const tag = S.cards.at(S.cardIdx).tag;
  set({ busy: true, wish: tag });
  await say(`好，就照牌上說的。${CARD[tag].hope}`, 900);
  const cands = pickCandidates(faceList(), tag);
  set({ cands, phase: "choose", chosen: -1 });
  await say("我這裡有三位，名字先不說。看臉、看他寫的話，選一位吧。", 200);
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
    addHearts(235, 110, 24, "#ff6fa8");
    await say("聖筊！成了！", 900);
    return reveal(c, res);
  }
  const label = res.mine ? "你有意，他無心" : res.theirs ? "他有意，你無心" : "笑筊";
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
  await say(`去吧。剪下紅線，帶著它去找${c.d.name}。`, 400);
  set({ busy: false });
}

async function cut() {
  if (S.phase !== "reveal" || anim.cut) return;
  anim.cut = performance.now();
  addHearts(150, 190, 30, "#ff4d6d");
  set({ phase: "cut" });
  await say(`緣分，就交給你了。`, 7000);
  set({ phase: "bye" });
  await say("下一位有緣人……", 3000);
  reset();
}

// ───────── 鍵盤（工作人員） ─────────
addEventListener("keydown", (e) => {
  if (e.key === "c" || e.key === "C" || e.key === "Enter") run(cut);
  else if (e.key === " ") {
    e.preventDefault();
    reset();
  } else if (e.key === "d" || e.key === "D") document.body.classList.toggle("debug");
  else if (e.key === "f" || e.key === "F") document.documentElement.requestFullscreen?.();
});

// 太久沒動作就重來（揭曉之後不算）。
setInterval(() => {
  if (S.phase !== "idle" && !["reveal", "cut", "bye"].includes(S.phase) && Date.now() - lastAct > 150000) reset();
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
  const step = { intro: 1, face: 1, seal: 1, read: 1, shuffle: 2, pick: 2, confirm: 2, choose: 3, advice: 3, throw: 4, throwing: 4, reveal: 5, cut: 5, bye: 5 }[S.phase] ?? 0;
  document.querySelectorAll("#steps li").forEach((li, i) => li.classList.toggle("on", i < step));

  // 牌面
  if (S.cardIdx >= 0) {
    const tag = S.cards.at(S.cardIdx).tag;
    const card = CARD[tag];
    $("cardStar").textContent = card.star;
    $("cardFortune").textContent = card.fortune;
    $("cardNeed").textContent = card.need;
    $("cardHope").textContent = card.hope;
    $("cardFront").style.setProperty("--tag", TAG_COLOR[tag]);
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
  $("reveal").hidden = !m || !["reveal", "cut", "bye"].includes(S.phase);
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
const MM = { x: 30, y: 92 };
const BALL = { x: MM.x + 32, y: MM.y + 72 };
const FACE_AT = { x: 187, y: 26, s: 2 };
const BLOCK_X = [192, 286];

function addHearts(x, y, n, color) {
  for (let i = 0; i < n; i += 1) {
    anim.hearts.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, life: 1, color });
  }
}

function drawFaceAt(fc, f, x, y, s, t, opts) {
  fc.p.g.clearRect(0, 0, art.FACE_W, art.FACE_H);
  art.drawFace(fc.p, f, t, opts);
  g.drawImage(fc.c, x, y, art.FACE_W * s, art.FACE_H * s);
}

function regionCenter(part) {
  const r = art.REGION[part];
  return { x: FACE_AT.x + (r.x + r.w / 2) * FACE_AT.s, y: FACE_AT.y + (r.y + r.h / 2) * FACE_AT.s };
}

function drawString(t, now) {
  const x0 = BALL.x + 10, y0 = BALL.y + 6, x1 = 132, y1 = 216;
  const pts = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    pts.push([x0 + (x1 - x0) * u + Math.sin(t * 2 + u * 7) * 2 * Math.sin(u * Math.PI), y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 6]);
  }
  let cutT = anim.cut ? (now - anim.cut) / 1000 : -1;
  for (let i = 0; i < pts.length - 1; i += 1) {
    let [ax, ay] = pts.at(i), [bx, by] = pts.at(i + 1);
    if (cutT >= 0) {
      const side = i < 12 ? -1 : 1;
      const k = Math.min(cutT, 2.5);
      const fall = k * k * 30 * (side < 0 ? (12 - i) / 12 : (i - 12) / 12);
      ax += side * k * 8; bx += side * k * 8;
      ay += fall; by += fall;
      if (cutT > 2.5) continue;
      if (i === 11 || i === 12) continue;
    }
    pen.line(ax, ay, bx, by, "#ff2d4a");
  }
  if (cutT >= 0 && cutT < 0.6) art.sparkle(pen, (x0 + x1) / 2, (y0 + y1) / 2 + 6, "#ffffff", 3);
}

function frame(now) {
  const t = now / 1000;
  art.drawStage(pen, t);
  const glow = ["read", "shuffle", "throwing"].includes(S.phase) ? 1 : S.phase === "idle" ? 0.25 : 0.5;
  art.drawMatchmaker(pen, MM.x, MM.y, t, { talk: speech.talking, ballGlow: glow + 0.3 * Math.sin(t * 3), wave: S.phase === "cut" ? Math.abs(Math.sin(t * 6)) : 0 });
  drawString(t, now);

  const ph = S.phase;
  const front = ["pick", "confirm"].includes(ph) && S.cardIdx >= 0 && anim.flip && now - anim.flip.t0 > 500;
  if ($("cardFront").hidden === front) $("cardFront").hidden = !front;
  if (["intro", "face", "seal", "read"].includes(ph)) {
    const hint = ph === "face" && S.part < PARTS.length ? PARTS.at(S.part).id : null;
    const glowIds = ph === "read" ? faceList().filter((id) => topTags(faceList()).slice(0, 1).includes(FRAGMENT[id].tag)) : [];
    drawFaceAt(face, S.face, FACE_AT.x, FACE_AT.y, FACE_AT.s, t, { hintPart: hint, glow: glowIds });
    if (anim.fly) {
      const u = Math.min(1, (now - anim.fly.t0) / 700);
      const e = 1 - (1 - u) ** 3;
      const to = regionCenter(anim.fly.part);
      const x = 250 + (to.x - 250) * e;
      const y = 230 + (to.y - 230) * e - Math.sin(u * Math.PI) * 30;
      const tile = art.fragmentTile(anim.fly.id, t, false);
      const s = 2 + (1 - e) * 1.5;
      g.drawImage(tile, Math.round(x - (tile.width * s) / 2), Math.round(y - (tile.height * s) / 2), Math.round(tile.width * s), Math.round(tile.height * s));
    }
    if (anim.flash) {
      const u = (now - anim.flash) / 600;
      if (u < 1) {
        g.globalAlpha = 1 - u;
        pen.rect(0, 0, art.W, art.H, "#ffffff");
        g.globalAlpha = 1;
      }
    }
  } else if (ph === "shuffle") {
    anim.shuffle = Math.max(0, anim.shuffle - 0.01);
    const speed = 0.4 + anim.shuffle * 6;
    anim.spin = (anim.spin ?? 0) + speed / 60;
    for (let k = 0; k < 7; k += 1) {
      const a = anim.spin + (k * Math.PI * 2) / 7;
      art.drawCardBack(pen, 215 + Math.cos(a) * (60 - S.shuffle * 20), 60 + Math.sin(a) * 28, t, false);
    }
    pen.rect(190, 160, 110, 4, "#3a1d6e");
    pen.rect(190, 160, Math.round(110 * S.shuffle), 4, "#f2c230");
  } else if (["pick", "confirm"].includes(ph)) {
    for (let i = 0; i < 3; i += 1) {
      const x = 168 + i * 50, y = 64;
      if (i === S.cardIdx && anim.flip) {
        const u = Math.min(1, (now - anim.flip.t0) / 500);
        const w = Math.round(40 * Math.abs(Math.cos(u * Math.PI)));
        if (u < 0.5) {
          g.save();
          g.translate(x + 20, 0);
          g.scale(Math.max(0.05, w / 40), 1);
          art.drawCardBack(pen, -20, y, t, true);
          g.restore();
        }
        continue;
      }
      g.globalAlpha = S.cardRejected.includes(i) ? 0.3 : 1;
      art.drawCardBack(pen, x, y + Math.round(Math.sin(t * 2 + i) * 2), t, false);
      g.globalAlpha = 1;
    }
    if (S.cardIdx >= 0 && anim.flip && now - anim.flip.t0 > 500) {
      art.drawCardFront(pen, 172, 30, 126, 124, TAG_COLOR[S.cards.at(S.cardIdx).tag]);
    }
  } else if (["choose", "advice", "throw", "throwing"].includes(ph)) {
    const focus = ph === "throw" || ph === "throwing";
    S.cands.forEach((c, i) => {
      const x = 126 + i * 76, y = 18;
      if (focus && i !== S.chosen) return;
      const fx = focus ? 126 + 76 : x;
      g.globalAlpha = c.rejected ? 0.35 : 1;
      art.drawPhotoFrame(pen, fx, y, 68, focus ? 70 : 150, i === S.chosen || (ph === "advice" && S.advice?.to === i));
      drawFaceAt(face2, Object.fromEntries(c.d.face.map((id) => [FRAGMENT[id].part, id])), fx + 10, y + 7, 1, t, {});
      g.globalAlpha = 1;
    });
    if (focus) drawThrow(now, t);
  } else if (["reveal", "cut", "bye"].includes(ph) && S.match) {
    const mine = S.face;
    const his = Object.fromEntries(S.match.face.map((id) => [FRAGMENT[id].part, id]));
    drawFaceAt(face, mine, 140, 20, 2, t, { glow: S.match.same });
    drawFaceAt(face2, his, 252, 20, 2, t, { glow: S.match.same });
    art.heart(pen, 240, 70 + Math.round(Math.sin(t * 4) * 2), "#ff4d6d");
  }

  if (ph === "idle") {
    for (let k = 0; k < 3; k += 1) art.sparkle(pen, 200 + k * 60, 60 + Math.sin(t + k) * 10, "#ffe9a8", 1 + (Math.floor(t * 2 + k) % 2));
  }

  // 愛心粒子
  anim.hearts = anim.hearts.filter((h) => h.life > 0);
  for (const h of anim.hearts) {
    h.x += h.vx / 60; h.y += h.vy / 60; h.vy += 1.5; h.life -= 1 / 90;
    g.globalAlpha = Math.max(0, h.life);
    art.heart(pen, h.x, h.y, h.color);
  }
  g.globalAlpha = 1;
  requestAnimationFrame(frame);
}

function drawThrow(now, t) {
  if (S.phase !== "throwing") {
    [[BLOCK_X.at(0), 0], [BLOCK_X.at(1), 1]].forEach(([x, k]) => {
      g.save();
      g.translate(x, 140 + Math.round(Math.sin(t * 3 + k) * 3));
      g.scale(2, 2);
      art.drawBlock(pen, 0, 0, false, Math.sin(t * 2 + k) * 0.2);
      g.restore();
    });
    return;
  }
  const el = (now - anim.throwAt) / 1000;
  const drop = (start, x, yes) => {
    const u = Math.max(0, Math.min(1, (el - start) / 1.1));
    const bounce = u < 1 ? Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u) * 26 : 0;
    const y = u < 1 ? 20 + (150 - 20) * Math.min(1, u * 1.6) - bounce : 150;
    const landed = u >= 1;
    const flipFace = landed ? yes : Math.floor(el * 12) % 2 === 0;
    const rot = landed ? 0 : el * 9;
    g.save();
    g.translate(x, y);
    g.scale(2, 2);
    art.drawBlock(pen, 0, 0, flipFace, rot);
    g.restore();
  };
  drop(0, BLOCK_X.at(0), anim.res.mine);
  if (el > 1.3) drop(1.3, BLOCK_X.at(1), anim.res.theirs);
}

// ───────── 版面縮放 ─────────
// data-box="x,y,w,h"：用舞台的像素座標擺 HTML。
for (const el of document.querySelectorAll("[data-box]")) {
  const [x, y, w, h] = el.dataset.box.split(",").map(Number);
  Object.assign(el.style, { left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})`, width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` });
}

function fit() {
  const wrap = $("wrap");
  const s = Math.min(innerWidth / art.W, innerHeight / art.H);
  wrap.style.width = Math.floor(art.W * s) + "px";
  wrap.style.height = Math.floor(art.H * s) + "px";
  document.documentElement.style.setProperty("--u", s + "px");
}
addEventListener("resize", fit);
fit();
reset();
requestAnimationFrame(frame);
