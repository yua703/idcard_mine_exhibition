/**
 * 製作端表單：欄位、擅長標籤、社群勾選、照片上傳，與 state 雙向同步。
 *
 * 每次內容改變都呼叫 `onChange()`：由 main.js 負責重畫預覽與本機暫存，
 * 這裡只管「表單 ↔ state」。
 */
import { LIMITS, SOCIAL_PLATFORMS } from "../config.js";
import { normalizeSkills } from "../shared/profile.js";
import { toast } from "../shared/toast.js";
import { studioState, setPhoto } from "./state.js";
import { studioDom as dom } from "./dom.js";
import { processPhoto } from "./photo.js";
import { startLoading } from "../shared/loading.js";

// 純文字欄位：key 對應 state.profile，值對應 index.html（製作端）的 id。
const TEXT_FIELDS = {
  name: "profileName",
  title: "profileTitle",
  company: "profileCompany",
  bio: "profileBio",
  phone: "profilePhone",
  email: "profileEmail",
  website: "profileWebsite"
};

let onChange = () => {};

function changed() {
  onChange();
}

/* ------------------------------ 照片 ------------------------------ */

function renderPhoto() {
  const url = studioState.photoUrl;
  dom.photoPreview.hidden = !url;
  dom.photoEmpty.hidden = Boolean(url);
  dom.photoRemove.hidden = !url;
  if (url) dom.photoPreview.src = url;
  else dom.photoPreview.removeAttribute("src");
}

async function acceptPhoto(file) {
  if (!file) return;
  dom.photoDrop.classList.add("is-busy");
  const stop = startLoading();
  try {
    setPhoto(await processPhoto(file), { dirty: true });
    renderPhoto();
    changed();
  } catch (err) {
    toast(err.message || "照片處理失敗。", 4800);
  } finally {
    stop();
    dom.photoDrop.classList.remove("is-busy");
    dom.photoInput.value = "";
  }
}

function bindPhoto() {
  dom.photoInput.addEventListener("change", () => acceptPhoto(dom.photoInput.files[0]));
  // 桌機可以直接把照片拖進方框。
  ["dragenter", "dragover"].forEach((type) => dom.photoDrop.addEventListener(type, (event) => {
    event.preventDefault();
    dom.photoDrop.classList.add("drag");
  }));
  ["dragleave", "drop"].forEach((type) => dom.photoDrop.addEventListener(type, () => {
    dom.photoDrop.classList.remove("drag");
  }));
  dom.photoDrop.addEventListener("drop", (event) => {
    event.preventDefault();
    acceptPhoto(event.dataTransfer && event.dataTransfer.files[0]);
  });
  dom.photoRemove.addEventListener("click", () => {
    setPhoto(null, { dirty: true });
    renderPhoto();
    changed();
  });
}

/* ------------------------------ 擅長標籤 ------------------------------ */

function renderSkills() {
  const skills = studioState.profile.skills;
  dom.skillList.replaceChildren(...skills.map((skill, index) => {
    const item = document.createElement("li");
    item.className = "skill-chip";
    const label = document.createElement("span");
    label.textContent = skill;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "skill-remove";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "移除 " + skill);
    remove.addEventListener("click", () => {
      studioState.profile.skills = skills.filter((_, i) => i !== index);
      renderSkills();
      changed();
      dom.skillInput.focus();
    });
    item.append(label, remove);
    return item;
  }));
  const full = skills.length >= LIMITS.skills;
  dom.skillInput.disabled = full;
  dom.skillInput.placeholder = full ? "已達 8 項" : (skills.length ? "再加一項" : "例如：插畫");
}

function addSkill() {
  // 一次貼上「插畫、UI, 攝影」也能拆成多個標籤。
  const parts = dom.skillInput.value.split(/[,，、\n]/).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return;
  const before = studioState.profile.skills.length;
  studioState.profile.skills = normalizeSkills(studioState.profile.skills.concat(parts));
  dom.skillInput.value = "";
  if (studioState.profile.skills.length === before) toast("這個項目已經有了，或已達 8 項。", 2800);
  renderSkills();
  changed();
}

function bindSkills() {
  dom.skillInput.addEventListener("keydown", (event) => {
    // isComposing：注音／倉頡選字時按 Enter 是確認選字，不是新增標籤。
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      addSkill();
    } else if (event.key === "Backspace" && !dom.skillInput.value && studioState.profile.skills.length) {
      studioState.profile.skills = studioState.profile.skills.slice(0, -1);
      renderSkills();
      changed();
    }
  });
  dom.skillInput.addEventListener("blur", addSkill);
}

/* ------------------------------ 社群 ------------------------------ */

function setLink(platform, account) {
  // 先暫存原始輸入（還沒打完的網址也要留著），正規化交給 normalizeProfile；
  // 這裡如果先 normalize，別的平台打到一半的網址會被當成壞資料丟掉。
  const current = Array.isArray(studioState.profile.links) ? studioState.profile.links : [];
  const others = current.filter((item) => item && item.platform !== platform);
  studioState.profile.links = account.trim() ? others.concat({ platform, account }) : others;
  changed();
}

function renderSocial() {
  const links = Array.isArray(studioState.profile.links) ? studioState.profile.links : [];
  dom.socialList.replaceChildren(...SOCIAL_PLATFORMS.map((platform) => {
    const link = links.find((item) => item.platform === platform.id);
    const row = document.createElement("div");
    row.className = "social-row" + (link ? " is-on" : "");

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "social-toggle";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = Boolean(link);
    const name = document.createElement("span");
    name.textContent = platform.label;
    toggleLabel.append(toggle, name);

    const account = document.createElement("input");
    account.className = "social-account";
    account.type = "text";
    account.maxLength = 120;
    account.autocomplete = "off";
    account.setAttribute("inputmode", "url");
    account.placeholder = platform.placeholder;
    account.value = link ? link.account : "";
    account.hidden = !link;
    account.setAttribute("aria-label", platform.label + " 帳號或網址");

    toggle.addEventListener("change", () => {
      row.classList.toggle("is-on", toggle.checked);
      account.hidden = !toggle.checked;
      if (toggle.checked) {
        account.focus();
      } else {
        account.value = "";
        setLink(platform.id, "");
      }
    });
    account.addEventListener("input", () => setLink(platform.id, account.value));

    row.append(toggleLabel, account);
    return row;
  }));
}

/* ------------------------------ 文字欄位 ------------------------------ */

function renderBioCount() {
  dom.bioCount.value = dom.profileBio.value.length + " / " + LIMITS.bio;
}

function bindTextFields() {
  Object.entries(TEXT_FIELDS).forEach(([key, id]) => {
    dom[id].addEventListener("input", () => {
      studioState.profile[key] = dom[id].value;
      if (key === "bio") renderBioCount();
      changed();
    });
  });
}

/** 把 state 寫回整張表單；載入本機暫存或雲端草稿後呼叫。 */
export function renderForm() {
  Object.entries(TEXT_FIELDS).forEach(([key, id]) => {
    dom[id].value = studioState.profile[key] || "";
  });
  renderBioCount();
  renderSkills();
  renderSocial();
  renderPhoto();
}

/**
 * 綁定所有事件；由 main.js 呼叫一次。
 * @param {() => void} handler 內容改變時呼叫
 */
export function initForm(handler) {
  onChange = handler;
  bindTextFields();
  bindSkills();
  bindPhoto();
  renderForm();
}
