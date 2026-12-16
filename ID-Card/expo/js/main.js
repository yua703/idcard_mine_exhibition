/**
 * 展場網頁：把 data.js 的內容畫進頁面，並處理
 * 倒數、地圖攤位、分類篩選、組別資訊面板、捲動淡入與導覽列。
 *
 * 所有文字都用 textContent 寫入；組別網址只接受 http(s)。
 */
import { CATEGORIES, EXPO, GROUPS, GUIDE, PEOPLE, SCHEDULE } from "./data.js";
import { daysUntil, isHttpUrl } from "./utils.js";

const $ = (id) => document.getElementById(id);
const catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

/** 目前選的分類（"all" 或分類 id），地圖與組別牆共用。 */
let activeCategory = "all";

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** 組號一律兩位數：G01、G18。 */
export function groupCode(id) {
  return "G" + String(id).padStart(2, "0");
}

/** 只接受 http(s)，其他一律當作還沒有網址。 */
function groupUrl(group) {
  return isHttpUrl(group.url) ? group.url : "";
}

function catTag(category, short = false) {
  const cat = catById[category];
  const tag = el("span", "cat cat--" + category);
  tag.append(el("span", "cat-dot"), document.createTextNode(short ? cat.label : cat.label + " · " + cat.en));
  return tag;
}

/* ------------------------------ 首屏與介紹 ------------------------------ */

function renderCountdown() {
  const days = daysUntil(new Date(), EXPO.openDate);
  const box = $("countdown");
  if (days > 0) {
    box.append(document.createTextNode("距離開展還有 "), el("b", "", String(days)), document.createTextNode(" 天"));
  } else if (days === 0) {
    box.append(el("b", "", "TODAY"), document.createTextNode(" 展覽就是今天！10:00–17:00"));
  } else {
    box.textContent = "展覽已圓滿落幕，謝謝每一位來訪的你。";
  }
}

function renderAbout() {
  $("tagline").textContent = EXPO.tagline;
  $("intro").replaceChildren(...EXPO.intro.map((text) => el("p", "", text)));
  $("themes").replaceChildren(...CATEGORIES.map((cat) => {
    const count = GROUPS.filter((g) => g.category === cat.id).length;
    const card = el("button", "theme theme--" + cat.id);
    card.type = "button";
    card.append(
      el("span", "theme-en", cat.en),
      el("strong", "theme-name", cat.theme),
      el("span", "theme-desc", cat.desc),
      el("span", "theme-meta", cat.label + " · " + count + " 組　看這類 →")
    );
    card.addEventListener("click", () => {
      setCategory(cat.id);
      $("groups").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return card;
  }));
}

function renderInfo() {
  const tiles = [
    ["DATE", "日期", "2027.01.07", "星期四"],
    ["TIME", "時間", "10:00–17:00", "10:00 開幕"],
    ["PLACE", "地點", "光華館 400", "國立臺北科技大學 4 樓"],
    ["SIGN UP", "報名截止", "01.04", "週一 23:59 · " + EXPO.register]
  ];
  $("infoTiles").replaceChildren(...tiles.map(([en, label, big, small]) => {
    const tile = el("div", "tile");
    const dt = el("dt");
    dt.append(el("span", "tile-en", en), document.createTextNode(label));
    const dd = el("dd");
    dd.append(el("strong", "", big), el("span", "", small));
    tile.append(dt, dd);
    return tile;
  }));
  $("infoMore").textContent = "主辦｜" + EXPO.organizer;
  $("schedule").replaceChildren(...SCHEDULE.map((item) => {
    const row = el("li", "slot");
    row.append(el("span", "slot-time", item.time.replace("–", "\n")), el("span", "slot-title", item.title));
    return row;
  }));
  $("organizer").textContent = "主辦單位｜" + EXPO.organizer;
}

function renderGuide() {
  $("guide").replaceChildren(...GUIDE.map((step) => {
    const item = el("li", "guide-step");
    item.append(el("strong", "", step.title), el("span", "", step.text));
    return item;
  }));
}

function renderPeople() {
  $("peopleList").replaceChildren(...PEOPLE.map((person, index) => {
    const card = el("li", "person person--" + (index % 3));
    const avatar = el("div", "person-photo");
    if (person.photo && (isHttpUrl(person.photo) || /^images\//.test(person.photo))) {
      const img = el("img");
      img.src = person.photo;
      img.alt = person.name;
      img.loading = "lazy";
      avatar.appendChild(img);
    } else {
      avatar.textContent = person.name.slice(0, 1);
    }
    card.append(avatar, el("strong", "person-name", person.name), el("span", "person-role", person.role || "評審 ／ 指導老師"));
    if (person.intro) card.appendChild(el("p", "person-intro", person.intro));
    return card;
  }));
}

/* ------------------------------ 篩選 ------------------------------ */

function renderChips(containerId) {
  const options = [{ id: "all", label: "全部" }].concat(CATEGORIES);
  $(containerId).replaceChildren(...options.map((option) => {
    const chip = el("button", "chip chip--" + option.id, option.label);
    chip.type = "button";
    chip.dataset.category = option.id;
    chip.setAttribute("aria-pressed", String(option.id === activeCategory));
    chip.addEventListener("click", () => setCategory(option.id));
    return chip;
  }));
}

function setCategory(category) {
  activeCategory = category;
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.setAttribute("aria-pressed", String(chip.dataset.category === category));
  });
  let shown = 0;
  GROUPS.forEach((group) => {
    const visible = category === "all" || group.category === category;
    if (visible) shown += 1;
    document.querySelector('[data-tile="' + group.id + '"]').hidden = !visible;
    document.querySelector('[data-spot="' + group.id + '"]').classList.toggle("is-dimmed", !visible);
  });
  const open = GROUPS.filter((g) => groupUrl(g)).length;
  $("groupCount").textContent = shown + " 組" + (open ? "，已開放 " + open + " 組" : "");
}

/* ------------------------------ 地圖與組別牆 ------------------------------ */

function renderMap() {
  $("mapSpots").replaceChildren(...GROUPS.map((group) => {
    const spot = el("button", "spot");
    spot.type = "button";
    spot.dataset.spot = group.id;
    spot.style.left = group.booth.x + "%";
    spot.style.top = group.booth.y + "%";
    spot.setAttribute("aria-label", groupCode(group.id) + " " + catById[group.category].label);
    spot.addEventListener("click", () => openSheet(group));
    return spot;
  }));
}

function renderWall() {
  $("groups-wall").replaceChildren(...GROUPS.map((group) => {
    const url = groupUrl(group);
    const item = el("li", "wall-item wall-item--" + group.category + (url ? " is-open" : ""));
    item.dataset.tile = group.id;
    const tile = el("button", "wall-tile");
    tile.type = "button";
    tile.setAttribute("aria-label", groupCode(group.id) + " " + catById[group.category].label + (url ? "，已開放" : "，尚未開放"));
    tile.append(el("span", "wall-g", "G"), el("span", "wall-num", String(group.id).padStart(2, "0")));
    tile.addEventListener("click", () => openSheet(group));
    item.appendChild(tile);
    return item;
  }));
}

/* ------------------------------ 組別資訊面板 ------------------------------ */

let sheetGroup = null;
let lastFocus = null;

function openSheet(group) {
  sheetGroup = group;
  lastFocus = document.activeElement;
  const url = groupUrl(group);
  const cat = catTag(group.category);
  cat.id = "sheetCat";
  $("sheetCat").replaceWith(cat);
  $("sheetTitle").textContent = groupCode(group.id);
  $("sheetName").textContent = group.name || "作品名稱即將公開";
  $("sheetLink").hidden = !url;
  if (url) $("sheetLink").href = url;
  $("sheetSoon").hidden = Boolean(url);
  $("sheet").hidden = false;
  $("sheetClose").focus();
}

function closeSheet() {
  $("sheet").hidden = true;
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}

function showOnMap(group) {
  closeSheet();
  if (activeCategory !== "all" && activeCategory !== group.category) setCategory("all");
  const spot = document.querySelector('[data-spot="' + group.id + '"]');
  spot.scrollIntoView({ behavior: "smooth", block: "center" });
  spot.classList.remove("is-flash");
  requestAnimationFrame(() => spot.classList.add("is-flash"));
}

function bindSheet() {
  $("sheetClose").addEventListener("click", closeSheet);
  $("sheet").addEventListener("click", (event) => {
    if (event.target === $("sheet")) closeSheet();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("sheet").hidden) closeSheet();
  });
  $("sheetMap").addEventListener("click", () => sheetGroup && showOnMap(sheetGroup));
}

/* ------------------------------ 捲動效果 ------------------------------ */

/** 區塊滑進畫面時淡入；導覽列標出目前所在區塊。 */
function bindScroll() {
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      reveal.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll(".reveal").forEach((node) => reveal.observe(node));

  const links = [...document.querySelectorAll(".nav a")];
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === "#" + entry.target.id));
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  links.forEach((link) => {
    const section = document.querySelector(link.getAttribute("href"));
    if (section) spy.observe(section);
  });
}

function init() {
  renderCountdown();
  renderAbout();
  renderInfo();
  renderGuide();
  renderPeople();
  renderChips("mapFilter");
  renderChips("groupFilter");
  renderMap();
  renderWall();
  setCategory("all");
  bindSheet();
  bindScroll();
  // 字標的 [ ] 張開動畫：等第一幀畫完再加 class，CSS transition 才會播放。
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("is-ready")));
}

if (typeof document !== "undefined") init();
