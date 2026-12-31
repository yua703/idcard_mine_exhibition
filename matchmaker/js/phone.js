/**
 * 手機端：只負責顯示和送出動作，流程由電視決定。
 */
import { PRELUDE, NODES, CARD, TAG_COLOR, ANSWERS } from "./data.js";
import { Pen } from "./pixel.js";
import * as art from "./art.js";
import { drawSoul } from "./soul.js";
import { drawScene, SCENE_W, SCENE_H } from "./scenes.js";
import { openLink } from "./link.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const room = (params.get("room") || "").toUpperCase();
let S = null;
let lastState = 0;
let lastKey = "";

const link = openLink(room, "phone", onMessage);
const act = (a, extra = {}) => link.send({ type: "act", a, ...extra });

// 連上電視：一直打招呼，直到收到狀態。（要先通過入場確認，才會跟電視打招呼）
let gateOk = false;
function hello() {
  if (gateOk) link.send({ type: "hello" });
}
setInterval(() => {
  if (gateOk && Date.now() - lastState > 4000) hello();
  if (S && Date.now() - lastState > 15000) setView("gone");
}, 1500);
if (!room) setView("gone");
else setView("gate");

function onMessage(msg) {
  if (msg.type !== "state" || msg.s.room !== room) return;
  lastState = Date.now();
  S = msg.s;
  render();
}

// ───────── 畫面切換 ─────────
const VIEW = { idle: "wait", prelude: "prelude", opening: "wait", intro: "wait", read: "wait", memory: "memory", shuffle: "shuffle", pick: "pick", confirm: "confirm", choose: "choose", advice: "advice", throw: "throw", throwing: "throwing", reveal: "reveal", cut: "reveal", bye: "reveal" };
const STEP = { memory: "1 走過的路", read: "1 走過的路", shuffle: "2 抽牌", pick: "2 抽牌", confirm: "2 抽牌", choose: "3 選人", advice: "3 選人", throw: "4 擲筊", throwing: "4 擲筊", reveal: "5 揭曉", cut: "5 揭曉", bye: "5 揭曉" };

function setView(v) {
  document.body.dataset.view = v;
}

function render() {
  if (!gateOk) return;
  let v = VIEW[S.phase] ?? "wait";
  if (v === "memory" && S.memStage !== "choose") v = "wait";
  if (v === "confirm" && S.askStage !== "choose") v = "wait"; // 回答先出現在電視上，問完才滑到手機
  if (v === "prelude") {
    startPrelude();
    if (pre.praying || S.prayed) v = "pray";
    if (S.wake) onWake();
  } else {
    stopPrelude();
    woke = false;
  }
  setView(v);
  document.body.classList.toggle("tap-next", !!S.tap);
  $("stepName").textContent = STEP[S.phase] ?? "";
  document.body.classList.toggle("is-busy", !!S.busy && !["prelude", "memory", "reveal", "cut", "bye"].includes(S.phase));

  if (v === "wait") {
    $("waitTitle").textContent = S.phase === "memory" ? (S.memStage === "effect" ? "媒婆收下了……" : "抬頭看電視") : S.phase === "read" ? "媒婆正在看你的心……" : S.phase === "opening" ? "布幕拉開了……" : S.phase === "intro" ? "媒婆在看你" : "請看電視";
    $("waitText").textContent = "注意聽媒婆說話";
  }
  const key = S.phase + "|" + S.memStage + "|" + S.askStage + "|" + S.question + "|" + S.node + "|" + S.cardRejected?.join() + "|" + S.cands?.map((c) => c.rejected).join() + "|" + !!S.match;
  if (key !== lastKey) {
    lastKey = key;
    if (v === "memory") buildScenes();
    if (v === "pick") buildCards();
    if (v === "confirm") buildCardFace();
    if (v === "choose") buildCands();
    if (v === "advice") $("adviceTitle").textContent = `媒婆說第${["一", "二", "三"][S.advice.to]}位跟你更合。你還要選第${["一", "二", "三"][S.advice.from]}位嗎？`;
    if (v === "reveal" && S.match) buildResult();
  }
  if (v === "shuffle") $("shuffleBar2").style.width = Math.round(S.shuffle * 100) + "%";
  if (v === "throwing") {
    $("throwTitle").textContent = S.resText ? (S.resText === "聖筊" ? "聖筊！成了！" : S.resText) : "神明正在決定……";
  }
}

// ───────── 點一下聽下一句 ─────────
$("tapNext").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  navigator.vibrate?.(10);
  act("next");
});

// ───────── 導入：黑底白字，一句一句 ─────────
const pre = { on: false, i: 0, at: 0, timer: 0, praying: false };
function startPrelude() {
  if (pre.on) return;
  Object.assign(pre, { on: true, i: 0, praying: false });
  showLine();
}
function stopPrelude() {
  pre.on = false;
  pre.praying = false;
  clearTimeout(pre.timer);
}
function showLine() {
  clearTimeout(pre.timer);
  const last = pre.i >= PRELUDE.length - 1;
  const el = $("preText");
  el.innerHTML = PRELUDE[pre.i].replace("一線", '<span class="red">一線</span>');
  el.classList.remove("in");
  void el.offsetWidth;
  el.classList.add("in");
  pre.at = performance.now();
  $("prayBtn").hidden = !last;
  $("preTap").hidden = last;
  act("line", { i: pre.i });
  // 不會自己換下一句，要觀眾點一下
}
function nextLine() {
  if (!pre.on || pre.praying || pre.i >= PRELUDE.length - 1) return;
  pre.i += 1;
  showLine();
}
document.querySelector('.view[data-for="prelude"]').addEventListener("click", (e) => {
  if (e.target.id === "prayBtn") return;
  if (performance.now() - pre.at > 600) nextLine();
});

// ───────── 閉眼默念：觀眾按「閉上雙眼」，之後由工作人員在電視那邊按 Z 開始 ─────────
let motionOk = false;
$("prayBtn").addEventListener("click", async () => {
  // 搖晃感應的權限已經在一進來的入場確認拿好了，這裡不會再跳任何視窗
  clearTimeout(pre.timer);
  pre.praying = true;
  act("pray");
  render();
});
let woke = false;
function onWake() {
  if (woke) return;
  woke = true;
  // 閉眼時不震；工作人員按 Z 的那一刻才震，叫他睜眼（只有安卓會震，iPhone 不支援網頁震動）
  navigator.vibrate?.([180, 90, 260]);
  $("prayTitle").textContent = "睜開眼睛吧";
  $("praySub").textContent = "請看電視";
}

// ───────── 小人影（手機上的） ─────────
function paintSoul(cv, marks, t, s = 0.55) {
  const g2 = cv.getContext("2d");
  g2.imageSmoothingEnabled = false;
  g2.clearRect(0, 0, cv.width, cv.height);
  drawSoul(g2, cv.width / 2, cv.height, t, marks, { s, metal: true, rim: "#8a2ab0" });
}

// ───────── 人生小畫面：往上滑 ─────────
function buildScenes() {
  const node = NODES.at(S.node);
  if (!node) return;
  $("memDots").textContent = NODES.map((_, i) => (i < S.node ? "●" : i === S.node ? "◉" : "○")).join("");
  const box = $("scenes");
  box.innerHTML = "";
  node.opts.forEach((o, k) => {
    const el = document.createElement("div");
    el.className = "scene";
    el.innerHTML = `<canvas width="${SCENE_W}" height="${SCENE_H}" data-scene="${o.id}"></canvas>`;
    dragUp(el, () => act("memory", { node: S.node, opt: k }));
    box.appendChild(el);
  });
}
(function loop() {
  if (document.body.dataset.view === "memory") {
    const t = performance.now() / 1000;
    document.querySelectorAll("canvas[data-scene]").forEach((cv, i) => drawScene(new Pen(cv.getContext("2d")), cv.dataset.scene, t + i * 0.37));
  }
  requestAnimationFrame(loop);
})();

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
    el.style.transform = `translateY(${dy}px) scale(${1 + Math.min(0.08, -dy / 900)})`;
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
      document.querySelectorAll(".scene").forEach((t) => t !== el && t.classList.add("fade"));
      done();
    } else el.style.transform = "";
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

// ───────── 手機動作：拜拜時算穩不穩、洗牌時搖、擲筊時偵測往上甩 ─────────
let shakeAcc = 0;
const SHAKE_MIN = 9; // 多用力才算在搖（m/s²）
const SHAKE_CAP = 95; // 每 0.15 秒最多前進多少（電視那邊 3200 算洗完）
setInterval(() => {
  if (shakeAcc > 0 && S?.phase === "shuffle") {
    // 每 0.15 秒最多算這麼多：再怎麼用力搖，也要搖大約 5 秒才洗得完
    act("shuffle", { d: Math.round(Math.min(shakeAcc, SHAKE_CAP)) });
    navigator.vibrate?.(12);
  }
  shakeAcc = 0;
}, 150);
addEventListener("devicemotion", (e) => {
  if (!S) return;
  const a = e.acceleration;
  const ag = e.accelerationIncludingGravity;
  const lin = a && a.x != null ? Math.hypot(a.x || 0, a.y || 0, a.z || 0) : null;
  const all = ag ? Math.hypot(ag.x || 0, ag.y || 0, ag.z || 0) : 0;
  // 往上甩：一下很大的加速度
  if (S.phase === "throw" && ((lin != null && lin > 16) || all > 26)) fire("throw");
  // 洗牌：搖手機（越用力洗得越快）
  if (S.phase === "shuffle") {
    // 門檻拉高：剛拿起手機、走路的晃動（大約 2～6）不算，要真的用力搖才算
    const m = lin != null ? lin : Math.max(0, all - 9.8);
    if (m > SHAKE_MIN) {
      shakeAcc += (m - SHAKE_MIN) * 5;
      $("shaker").classList.remove("shake");
      void $("shaker").offsetWidth;
      $("shaker").classList.add("shake");
    }
  }
});

let fired = "";
function fire(a) {
  const key = a + S.phase + S.chosen + S.cardIdx;
  if (fired === key || S.busy) return;
  fired = key;
  navigator.vibrate?.([40, 40, 80]);
  act(a);
}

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
  el.innerHTML = `<b class="star">${card.star}</b><canvas width="40" height="30"></canvas><small class="meaning">${card.meaning}</small><p>${card.fortune}</p>`;
  const cv = el.querySelector("canvas");
  art.drawLenormand(new Pen(cv.getContext("2d")), 20, 15, card.icon);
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
    b.innerHTML = `<canvas width="36" height="38"></canvas><div><b>第${["一", "二", "三"][i]}位${c.rejected ? "（沒緣分）" : ""}</b><em class="nick">${c.nick ?? ""}</em><small>${c.intro}</small><p>${c.poem}</p></div>`;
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
    if (y0 !== null && e.clientY - y0 < -60) fire("throw");
    y0 = null;
  });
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

  const sc = document.createElement("canvas");
  sc.width = 48;
  sc.height = 60;
  const draw = (marks, x, y, s) => {
    paintSoul(sc, marks, 0.3);
    g.drawImage(sc, x, y, sc.width * s, sc.height * s);
  };
  draw(S.marks, 60, 150, 5);
  draw(m.marks, 420, 150, 5);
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

// ───────── 入場確認：一掃進來就先把「搖晃感應」的權限確認好，之後體驗中不會再被打斷 ─────────
// iPhone：一定要觀眾按一下按鈕，才能跳出「允許取用動作與方向」的視窗（網頁不能自己跳）。
// 安卓：不用問權限，按了開始就直接確認手機收得到感應。
let lastMotion = 0;
addEventListener("devicemotion", () => (lastMotion = Date.now()));
const inApp = /Line\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Threads/i.test(navigator.userAgent);
const skipCheck = /[?&](local|nosensor)\b/.test(location.search); // 電腦測試用
function passGate() {
  gateOk = true;
  setView("wait");
  hello();
}
function gateMsg(title, sub, canRetry) {
  $("gateTitle").textContent = title;
  $("gateSub").innerHTML = sub;
  $("gateBtn").hidden = !canRetry;
  $("gateBtn").disabled = false;
}
if (room && inApp) {
  gateMsg("請用手機的瀏覽器打開", "你現在是在 LINE／IG 裡面開的，<br>這裡感應不到手機的搖晃。<br><br>請點右上角「⋯」，選「用 Safari／Chrome 開啟」，<br>或用手機相機重新掃 QR code。", false);
}
$("gateBtn").addEventListener("click", async () => {
  $("gateBtn").disabled = true;
  if (skipCheck) return passGate();
  let r = "unsupported";
  try {
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      r = await DeviceMotionEvent.requestPermission();
      if (typeof DeviceOrientationEvent?.requestPermission === "function") await DeviceOrientationEvent.requestPermission().catch(() => {});
    }
  } catch {
    r = "denied";
  }
  if (r === "denied") {
    return gateMsg(
      "需要允許「動作與方向」",
      "剛剛的視窗被按了「不允許」。<br>iPhone 會記住這個選擇，<br>請把 Safari 完全關掉（從下往上滑、把它滑掉），<br>再重新掃一次 QR code，這次按「允許」。",
      true
    );
  }
  // 有權限的手機，就算放著不動也會一直收到感應：等一下確認真的收得到
  const t0 = Date.now();
  while (Date.now() - t0 < 1500 && Date.now() - lastMotion > 500) await new Promise((res) => setTimeout(res, 100));
  if (Date.now() - lastMotion <= 500) {
    motionOk = true;
    navigator.vibrate?.(30);
    return passGate();
  }
  gateMsg("這支手機感應不到搖晃", "請確認是用 Safari 或 Chrome 打開的，<br>或換一支手機再掃一次 QR code。", true);
});
