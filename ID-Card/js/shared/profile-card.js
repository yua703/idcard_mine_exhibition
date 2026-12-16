/**
 * 個人頁卡片的畫面（手機優先、置中）。
 *
 * 觀看端（感應 NFC 後看到的頁面）與製作端的「預覽」都呼叫
 * `renderProfileCard()`，確保「預覽長怎樣，發布出去就長怎樣」。
 *
 * 由上而下：藍色色帶 → 置中的方形大頭照 → 姓名／身分／單位 →
 * 自我介紹 → 擅長標籤 → 聯絡按鈕（直排）→ 存進通訊錄／分享。
 *
 * 所有使用者文字一律用 textContent 寫入，網址都先經過 social.js 的
 * 安全檢查，避免把輸入內容當成 HTML 或 `javascript:` 連結。
 */
import { contactActions } from "./social.js";
import { initialsOf, normalizeProfile } from "./profile.js";
import { normalizeHttpUrl } from "../utils/format.js";

function el(tag, className, textValue) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textValue !== undefined) node.textContent = textValue;
  return node;
}

/** 網站顯示用文字：去掉 https:// 與結尾斜線。 */
function prettyUrl(href) {
  return href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function linkButton(label, href, kind, external) {
  const link = el("a", "pcard-link pcard-link--" + kind);
  link.href = href;
  link.append(el("span", "pcard-link-label", label), el("span", "pcard-link-arrow", external ? "↗" : "→"));
  if (external) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return link;
}

/**
 * 把個人資料畫進 container（會清空原本內容）。
 *
 * @param {HTMLElement} container
 * @param {object} rawProfile
 * @param {{ photoUrl?: string, withActions?: boolean, preview?: boolean }} [options]
 * @returns {{ saveBtn: HTMLButtonElement|null, shareBtn: HTMLButtonElement|null, tip: HTMLElement|null }}
 */
export function renderProfileCard(container, rawProfile, options = {}) {
  const profile = normalizeProfile(rawProfile);
  const card = el("article", "pcard" + (options.preview ? " pcard--preview" : ""));

  card.appendChild(el("div", "pcard-band"));

  // 大頭照置中；沒有照片時用姓名縮寫。
  const photo = el("div", "pcard-photo");
  if (options.photoUrl) {
    const img = el("img");
    img.src = options.photoUrl;
    img.alt = profile.name ? profile.name + " 的照片" : "大頭照";
    img.decoding = "async";
    photo.appendChild(img);
  } else {
    photo.classList.add("is-empty");
    photo.appendChild(el("span", "pcard-initials", initialsOf(profile.name)));
  }
  card.appendChild(photo);

  const body = el("div", "pcard-body");
  body.appendChild(el("h1", "pcard-name", profile.name || (options.preview ? "你的名字" : "ID Card")));
  if (profile.title) body.appendChild(el("p", "pcard-role", profile.title));
  if (profile.company) body.appendChild(el("p", "pcard-org", profile.company));

  if (profile.bio) body.appendChild(el("p", "pcard-bio", profile.bio));

  if (profile.skills.length) {
    const list = el("ul", "pcard-skills");
    list.setAttribute("aria-label", "擅長");
    profile.skills.forEach((skill) => list.appendChild(el("li", "", skill)));
    body.appendChild(list);
  }

  const links = el("nav", "pcard-links");
  links.setAttribute("aria-label", "聯絡方式");
  contactActions(profile).forEach((action) => {
    links.appendChild(linkButton(action.label, action.href, action.kind, action.external));
  });
  const website = normalizeHttpUrl(profile.website);
  if (website) links.appendChild(linkButton(prettyUrl(website), website, "web", true));
  if (links.childElementCount) body.appendChild(links);

  let saveBtn = null;
  let shareBtn = null;
  let tip = null;
  if (options.withActions) {
    const row = el("div", "pcard-actions");
    saveBtn = el("button", "primary-btn pcard-save");
    saveBtn.type = "button";
    saveBtn.append(el("span", "", "存進通訊錄"), el("span", "arrow", "→"));
    shareBtn = el("button", "secondary-btn pcard-share", "分享");
    shareBtn.type = "button";
    row.append(saveBtn, shareBtn);
    body.appendChild(row);
    tip = el("p", "pcard-tip");
    tip.hidden = true;
    tip.setAttribute("role", "status");
    body.appendChild(tip);
  }

  card.appendChild(body);
  card.appendChild(el("footer", "pcard-foot", "ID CARD · NFC"));

  container.replaceChildren(card);
  return { saveBtn, shareBtn, tip };
}
