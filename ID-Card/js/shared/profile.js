/**
 * 個人頁資料的正規化。
 *
 * 製作端、雲端存檔與觀看端都用同一套規則整理資料：只接受字串、
 * 修剪空白、截到長度上限。這樣舊資料、手動改壞的 JSON 或惡意輸入，
 * 都不會讓頁面炸掉，也不會把奇怪的型別寫進資料庫。
 */
import { DEFAULT_PROFILE, LIMITS } from "../config.js";
import { normalizeLinks } from "./social.js";

/** 只接受字串，修剪後截到 max 字。 */
function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * 擅長項目：去空白、去重複（不分大小寫）、每項 16 字、最多 8 項。
 *
 * @param {unknown} value
 * @returns {string[]}
 */
export function normalizeSkills(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const skills = [];
  for (const item of value) {
    const skill = text(item, LIMITS.skill).replace(/\s+/g, " ");
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
    if (skills.length >= LIMITS.skills) break;
  }
  return skills;
}

/**
 * 把任意輸入整理成乾淨的 profile 物件。
 * 自我介紹保留換行，但把連續三個以上的空行壓成一個空行。
 *
 * @param {unknown} raw
 * @returns {typeof DEFAULT_PROFILE}
 */
export function normalizeProfile(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const bio = typeof source.bio === "string"
    ? source.bio.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, LIMITS.bio)
    : "";
  return {
    ...DEFAULT_PROFILE,
    name: text(source.name, LIMITS.name),
    title: text(source.title, LIMITS.title),
    company: text(source.company, LIMITS.company),
    bio,
    skills: normalizeSkills(source.skills),
    phone: text(source.phone, LIMITS.phone),
    email: text(source.email, LIMITS.email),
    website: text(source.website, LIMITS.website),
    links: normalizeLinks(source.links)
  };
}

/**
 * 有沒有填任何內容；空白的個人頁不該被存上雲端或發布。
 *
 * @param {object} profile
 * @returns {boolean}
 */
export function hasProfileContent(profile) {
  const p = normalizeProfile(profile);
  return Boolean(
    p.name || p.title || p.company || p.bio || p.skills.length ||
    p.phone || p.email || p.website || p.links.length
  );
}

/**
 * 姓名縮寫：沒有照片時，個人頁用它當大頭貼。
 * 中文取第一個字（多半是姓），英文取前兩個單字的首字母。
 *
 * @param {string} name
 * @returns {string}
 */
export function initialsOf(name) {
  const value = String(name || "").trim();
  if (!value) return "ID";
  if (/^[㐀-鿿]/.test(value)) return value[0];
  const words = value.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join("");
}
