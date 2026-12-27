/**
 * 手機端：只負責顯示和送出動作，流程由電視決定。
 */
import { PARTS, FRAGMENTS, FRAGMENT, CARD, TAG_COLOR, ANSWERS } from "./data.js";
import { Pen } from "./pixel.js";
import * as art from "./art.js";
import { openLink } from "./link.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const room = (params.get("room") || "").toUpperCase();
let S = null;
let lastState = 0;
let lastKey = "";

const link = openLink(room, "phone", onMessage);
const act = (a, extra = {}) => link.send({ type: "act", a, ...extra });

// 連上電視：一直打招呼，直到收到狀態。
function hello() {
  link.send({ type: "hello" });
}
hello();
setInterval(() => {
  if (Date.now() - lastState > 4000) hello();
  if (S && Date.now() - lastState > 15000) setView("gone");
}, 1500);
if (!room) setView("gone");

function onMessage(msg) {
  if (msg.type !== "state" || msg.s.room !== room) return;
  lastState = Date.now();
  S = msg.s;
  render();
}

// ───────── 畫面切換 ─────────
const VIEW = { idle: "wait", intro: "wait", read: "wait", face: "face", seal: "seal", shuffle: "shuffle", pick: "pick", confirm: "confirm", choose: "choose", advice: "advice", throw: "throw", throwing: "throwing", reveal: "reveal", cut: "reveal", bye: "reveal" };
const STEP = { face: "1 拼面相", seal: "1 拼面相", read: "1 拼面相", shuffle: "2 抽牌", pick: "2 抽牌", confirm: "2 抽牌", choose: "3 選人", advice: "3 選人", throw: "4 擲筊", throwing: "4 擲筊", reveal: "5 揭曉", cut: "5 揭曉", bye: "5 揭曉" };

function setView(v) {
  document.body.dataset.view = v;
}

function render() {
  const v = VIEW[S.phase] ?? "wait";
  setView(v);
  $("stepName").textContent = STEP[S.phase] ?? "";
  document.body.classList.toggle("is-busy", !!S.busy && !["face", "reveal", "cut", "bye"].includes(S.phase));

  if (v === "wait") {
    const intro = S.phase === "intro";
    $("waitTitle").textContent = S.phase === "read" ? "媒婆正在看你的臉……" : S.phase === "opening" ? "布幕拉開了……" : intro ? "媒婆在看你" : "請看電視";
    $("waitText").textContent = intro && S.ready ? "準備好了，就把你的心交出來。" : "注意聽媒婆說話";
    $("startBtn").hidden = !(intro && S.ready);
  }
  const key = S.phase + "|" + S.question + "|" + S.part + "|" + S.cardRejected?.join() + "|" + S.cands?.map((c) => c.rejected).join() + "|" + !!S.match;
  if (key !== lastKey) {
    lastKey = key;
    if (v === "face") buildTiles();
    if (v === "pick") buildCards();
    if (v === "confirm") buildCardFace();
    if (v === "choose") buildCands();
    if (v === "advice") $("adviceTitle").textContent = `媒婆說第${["一", "二", "三"][S.advice.to]}位跟你更合。你還要選第${["一", "二", "三"][S.advice.from]}位嗎？`;
    if (v === "reveal" && S.match) buildResult();
  }
  if (v === "shuffle") $("shuffleBar").style.width = Math.round(S.shuffle * 100) + "%";
  if (v === "throwing") {
    $("throwTitle").textContent = S.resText ? (S.resText === "聖筊" ? "聖筊！成了！" : S.resText) : "神明正在決定……";
  }
}

// ───────── 開始（順便要動作感測權限） ─────────
let motionOk = false;
$("startBtn").addEventListener("click", async () => {
  try {
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      motionOk = (await DeviceMotionEvent.requestPermission()) === "granted";
    } else motionOk = true;
  } catch {
    motionOk = false;
  }
  act("start");
});

// ───────── 小臉 ─────────
function faceObj(list) {
  return Object.fromEntries(list.map((id) => [FRAGMENT[id].part, id]));
}
function paintFace(cv, f, t) {
  const p = new Pen(cv.getContext("2d"));
  p.g.clearRect(0, 0, cv.width, cv.height);
  art.drawFace(p, f, t);
}
function paintTile(cv, id, t) {
  const tile = art.fragmentTile(id, t);
  cv.width = tile.width;
  cv.height = tile.height;
  cv.getContext("2d").drawImage(tile, 0, 0);
}

// 每 0.2 秒讓手機上的像素圖動一下。
setInterval(() => {
  if (!S) return;
  const t = performance.now() / 1000;
  paintFace($("myFace"), S.face, t);
  paintFace($("sealFace"), S.face, t);
  document.querySelectorAll("canvas[data-frag]").forEach((cv) => paintTile(cv, cv.dataset.frag, t));
  document.querySelectorAll("canvas[data-face]").forEach((cv) => paintFace(cv, faceObj(cv.dataset.face.split(",")), t));
}, 200);

// ───────── 拼面相：往上滑 ─────────
function buildTiles() {
  const part = PARTS.at(S.part);
  if (!part) return;
  $("faceTitle").textContent = `${S.part + 1} / 5　${part.name}`;
  const box = $("tiles");
  box.innerHTML = "";
  for (const f of FRAGMENTS.filter((x) => x.part === part.id)) {
    const el = document.createElement("div");
    el.className = "tile";
    el.style.setProperty("--tag", TAG_COLOR[f.tag]);
    el.innerHTML = `<canvas data-frag="${f.id}"></canvas><b>${f.name}</b><small>${f.meaning}</small>`;
    paintTile(el.querySelector("canvas"), f.id, 0);
    dragUp(el, () => act("place", { part: S.part, id: f.id }));
    box.appendChild(el);
  }
}

function dragUp(el, done) {
  let y0 = null, t0 = 0;
  el.addEventListener("pointerdown", (e) => {
    if (S?.busy) return;
    y0 = e.clientY;
    t0 = performance.now();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add("drag");
  });
  el.addEventListener("pointermove", (e) => {
    if (y0 === null) return;
    const dy = Math.min(0, e.clientY - y0);
    el.style.transform = `translateY(${dy}px) scale(${1 + Math.min(0.15, -dy / 600)})`;
  });
  const end = (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    const fast = dy < -30 && performance.now() - t0 < 250;
    y0 = null;
    el.classList.remove("drag");
    if (dy < -80 || fast) {
      el.classList.add("gone");
      navigator.vibrate?.(30);
      document.querySelectorAll(".tile").forEach((t) => t !== el && t.classList.add("fade"));
      done();
    } else el.style.transform = "";
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// ───────── 搖一搖 ─────────
let shakes = [];
addEventListener("devicemotion", (e) => {
  if (!S) return;
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a) return;
  const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
  const now = Date.now();
  if (S.phase === "seal" && m > 22) {
    shakes = shakes.filter((t) => now - t < 800);
    shakes.push(now);
    if (shakes.length >= 3) {
      shakes = [];
      fire("seal");
    }
  }
  if (S.phase === "throw" && m > 20) fire("throw");
});

let fired = "";
function fire(a) {
  const key = a + S.phase + S.chosen + S.cardIdx;
  if (fired === key || S.busy) return;
  fired = key;
  navigator.vibrate?.([40, 40, 80]);
  act(a);
}
$("sealBtn").addEventListener("click", () => fire("seal"));

// ───────── 洗牌 ─────────
{
  const pad = $("pad");
  let last = null, acc = 0;
  pad.addEventListener("pointerdown", (e) => {
    last = [e.clientX, e.clientY];
    pad.setPointerCapture?.(e.pointerId);
  });
  pad.addEventListener("pointermove", (e) => {
    if (!last) return;
    acc += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
    last = [e.clientX, e.clientY];
    pad.style.setProperty("--x", e.offsetX + "px");
    pad.style.setProperty("--y", e.offsetY + "px");
  });
  const up = () => (last = null);
  pad.addEventListener("pointerup", up);
  pad.addEventListener("pointercancel", up);
  setInterval(() => {
    if (acc > 0 && S?.phase === "shuffle") {
      act("shuffle", { d: Math.round(acc) });
      navigator.vibrate?.(8);
    }
    acc = 0;
  }, 120);
}

// ───────── 抽牌 ─────────
function buildCards() {
  const row = $("cardRow");
  row.innerHTML = "";
  [0, 1, 2].forEach((i) => {
    const b = document.createElement("button");
    b.className = "cardback";
    b.disabled = S.cardRejected.includes(i);
    b.innerHTML = "<span>✦</span>";
    b.addEventListener("click", () => {
      if (S.busy) return;
      b.classList.add("picked");
      act("pick", { i });
    });
    row.appendChild(b);
  });
}

function buildCardFace() {
  const c = S.cards.at(S.cardIdx);
  if (!c?.tag) return;
  const card = CARD[c.tag];
  const el = $("cardFace");
  el.style.setProperty("--tag", TAG_COLOR[c.tag]);
  const gua = card.lines.map((on) => `<i class="${on ? "yang" : "yin"}"></i>`).join("");
  el.innerHTML = `<b class="star">${card.star}</b><div class="gua">${gua}</div><small>你的運勢</small><p>${card.fortune}</p>`;
  $("askText").textContent = S.question || "";
  const box = $("answers");
  box.innerHTML = "";
  ANSWERS.forEach((label, k) => {
    const b = document.createElement("button");
    b.className = "big" + (k === 2 ? " ghost" : "");
    b.textContent = label;
    b.addEventListener("click", () => !S.busy && act("confirm", { k }));
    box.appendChild(b);
  });
}

// ───────── 選人 ─────────
function buildCands() {
  const list = $("candList");
  list.innerHTML = "";
  S.cands.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "cand";
    b.disabled = c.rejected;
    b.innerHTML = `<canvas width="36" height="38"></canvas><div><b>第${["一", "二", "三"][i]}位${c.rejected ? "（沒緣分）" : ""}</b><small>${c.intro}</small><p>${c.poem}</p></div>`;
    art.drawSilhouette(new Pen(b.querySelector("canvas").getContext("2d")), 0, 0, 0);
    b.addEventListener("click", () => !S.busy && act("choose", { i }));
    list.appendChild(b);
  });
}
$("keepBtn").addEventListener("click", () => !S.busy && act("advice", { keep: true }));
$("switchBtn").addEventListener("click", () => !S.busy && act("advice", { keep: false }));

// ───────── 擲筊：往下滑 ─────────
{
  const pad = $("throwPad");
  let y0 = null;
  pad.addEventListener("pointerdown", (e) => {
    y0 = e.clientY;
    pad.setPointerCapture?.(e.pointerId);
  });
  pad.addEventListener("pointerup", (e) => {
    if (y0 !== null && e.clientY - y0 > 60) fire("throw");
    y0 = null;
  });
  pad.addEventListener("click", () => !motionOk && fire("throw"));
}

// ───────── 結果圖 ─────────
function wrapText(g, text, x, y, maxW, lh) {
  let line = "";
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxW) {
      g.fillText(line, x, y);
      line = ch;
      y += lh;
    } else line += ch;
  }
  if (line) {
    g.fillText(line, x, y);
    y += lh;
  }
  return y;
}

function buildResult() {
  const m = S.match;
  $("revealTitle").textContent = `你的命定之人：${m.name}`;
  const W = 720, H = 1280;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#1a0f2e";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#8c1d2c";
  g.fillRect(0, 0, W, 120);
  g.fillStyle = "#f2c230";
  g.fillRect(0, 116, W, 6);
  g.textAlign = "center";
  g.fillStyle = "#ffe24a";
  g.font = "900 52px 'PingFang TC','Noto Sans TC',sans-serif";
  g.fillText("G18", W / 2, 80);

  const fc = art.faceCanvas();
  const draw = (f, x, y, s) => {
    fc.p.g.clearRect(0, 0, art.FACE_W, art.FACE_H);
    art.drawFace(fc.p, f, 0.3, { glow: [] });
    g.drawImage(fc.c, x, y, art.FACE_W * s, art.FACE_H * s);
  };
  draw(S.face, 60, 170, 5);
  draw(faceObj(m.face), 420, 170, 5);
  g.fillStyle = "#ff4d6d";
  g.font = "900 72px sans-serif";
  g.fillText("♥", W / 2, 330);
  g.font = "700 30px 'PingFang TC','Noto Sans TC',sans-serif";
  g.fillStyle = "#c9a8ff";
  g.fillText("你的心中面相", 180, 490);
  g.fillText("他的心中面相", 540, 490);

  g.fillStyle = "#fff6e0";
  g.fillRect(60, 530, W - 120, 150);
  g.fillStyle = "#2a1646";
  g.font = "700 30px 'PingFang TC','Noto Sans TC',sans-serif";
  g.fillText(`你抽到的牌：${m.star}`, W / 2, 585);
  g.font = "900 64px 'PingFang TC','Noto Sans TC',sans-serif";
  g.fillStyle = "#8c1d2c";
  g.fillText(m.name, W / 2, 655);

  g.textAlign = "left";
  g.fillStyle = "#fff6e0";
  g.font = "500 32px 'PingFang TC','Noto Sans TC',sans-serif";
  let y = 760;
  for (const line of m.reasons) y = wrapText(g, line, 70, y, W - 140, 48) + 14;

  g.textAlign = "center";
  g.fillStyle = "#ffe9a8";
  g.font = "700 30px 'PingFang TC','Noto Sans TC',sans-serif";
  g.fillText("「其實不是我算得準，是你的心自己說的。」", W / 2, H - 120);
  g.fillStyle = "#9a86d8";
  g.font = "500 24px sans-serif";
  g.fillText("NOW [  ] HERE · 北科大互動設計系 113 級", W / 2, H - 60);

  const url = cv.toDataURL("image/png");
  $("resultImg").src = url;
  $("saveBtn").onclick = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], "G18.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: "G18" });
    } catch {}
    const a = document.createElement("a");
    a.href = url;
    a.download = "G18.png";
    a.click();
  };
}
