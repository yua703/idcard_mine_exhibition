/**
 * 大頭照處理：在瀏覽器裡置中裁成正方形、縮到 720px、存成 JPEG。
 *
 * 手機原圖動輒 5–10 MB；先在本機壓到 100 KB 左右再上傳，
 * 觀看端打開更快，也不會吃掉 Supabase 免費方案的空間。
 */
import { PHOTO } from "../config.js";

/** 讀成 <img>；瀏覽器會自動套用 EXIF 方向，直拍照片不會躺下。 */
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("這個檔案無法當成圖片開啟。"));
    img.src = url;
  });
}

/**
 * 計算置中正方形裁切範圍（純函式，方便測試）。
 *
 * @param {number} width
 * @param {number} height
 * @returns {{ sx: number, sy: number, side: number }}
 */
export function squareCrop(width, height) {
  const side = Math.min(width, height);
  return {
    sx: Math.round((width - side) / 2),
    // 直式照片稍微偏上裁，人像的臉通常在上半部。
    sy: Math.round(Math.max(0, (height - side) * (height > width ? 0.3 : 0.5))),
    side
  };
}

/**
 * 把使用者選的圖片轉成正方形 JPEG。
 *
 * @param {File} file
 * @returns {Promise<Blob>}
 */
export async function processPhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("請選擇圖片檔（JPG、PNG、HEIC 等）。");
  if (file.size > PHOTO.maxInputBytes) throw new Error("照片超過 15 MB，請換一張較小的。");

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const { sx, sy, side } = squareCrop(img.naturalWidth, img.naturalHeight);
    const size = Math.min(PHOTO.size, side);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("無法處理照片，請換個瀏覽器再試。");
    // PNG 透明背景轉 JPEG 會變黑；先鋪一層與網站相同的灰白底。
    context.fillStyle = "#ecebe6";
    context.fillRect(0, 0, size, size);
    context.imageSmoothingQuality = "high";
    context.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO.quality));
    if (!blob) throw new Error("照片轉檔失敗，請換一張再試。");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Blob → data URL（本機暫存用）。 */
export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** data URL → Blob（從本機暫存還原照片）。 */
export async function dataUrlToBlob(dataUrl) {
  const response = await fetch(dataUrl);
  return response.blob();
}
