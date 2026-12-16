/**
 * 製作端的可變狀態。觀看端不會載入這個檔案。
 */
import { DEFAULT_PROFILE } from "../config.js";

export const studioState = {
  profile: { ...DEFAULT_PROFILE, skills: [], links: [] },

  // 大頭照：blob 是裁切壓縮後的 JPEG；url 是給 <img> 用的 object URL。
  // photoDirty = 還沒上傳到雲端草稿的新照片。
  photoBlob: null,
  photoUrl: "",
  photoDirty: false,

  // 雲端身分；未登入時都是空值。
  userId: "",
  cardCode: "",
  publishedVersion: 0
};

/**
 * 換一張照片（或傳 null 移除），並釋放舊的 object URL。
 *
 * @param {Blob|null} blob
 * @param {{ dirty?: boolean }} [options]
 */
export function setPhoto(blob, { dirty = true } = {}) {
  if (studioState.photoUrl) URL.revokeObjectURL(studioState.photoUrl);
  studioState.photoBlob = blob || null;
  studioState.photoUrl = blob ? URL.createObjectURL(blob) : "";
  studioState.photoDirty = dirty;
}
