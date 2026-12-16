/**
- AR 內容的排版與換頁。
 */
import { CARD_H, CARD_W, CARD_W_CM, PANEL_TYPES } from "../config.js";
import { arState } from "./state.js";
import { clamp } from "../utils/format.js";
import { getPageMedia, stopActiveVideo } from "../media/textures.js";
import { closePanel, openPanel } from "./panel.js";
import { updateHud } from "./hud.js";
import { toast } from "../shared/toast.js";
import { on } from "../events.js";

// 記錄目前鏡頭裡偵測到的辨識圖與防誤判切換計時器
const trackedTargets = new Set();
let pendingSwitchTimer = null;
let pendingTargetIndex = -1;
let lostGraceTimer = null;

function isWristLocked() {
  return (arState.currentPage === 1 || arState.currentPage === 2) && Date.now() < (arState.wristLockUntil || 0);
}

function clearPendingSwitch() {
  if (pendingSwitchTimer !== null) {
    window.clearTimeout(pendingSwitchTimer);
    pendingSwitchTimer = null;
  }
  pendingTargetIndex = -1;
}

function clearLostGrace() {
  if (lostGraceTimer !== null) {
    window.clearTimeout(lostGraceTimer);
    lostGraceTimer = null;
  }
}

function loadRawTexture(url) {
  return new Promise((resolve) => {
    if (!window.AFRAME || !window.AFRAME.THREE || !url) {
      resolve(null);
      return;
    }
    const loader = new window.AFRAME.THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        if ("colorSpace" in tex) {
          tex.colorSpace = window.AFRAME.THREE.SRGBColorSpace;
        }
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });
}

async function resolveStage3WorkTexture(page, baseMedia, letter) {
  const slug = arState.slug || "my-card";
  const imgEl = baseMedia && baseMedia.texture && baseMedia.texture.image;
  const baseSrc = (imgEl && (imgEl.currentSrc || imgEl.src)) || page.mediaUrl || "";

  const fileNames = [
    `${letter}.webp`,
    `${letter.toLowerCase()}.webp`,
    `${letter}.png`,
    `${letter.toLowerCase()}.png`
  ];

  const urls = [];
  for (const name of fileNames) {
    if (baseSrc) {
      try {
        urls.push(new URL(name, baseSrc).href);
      } catch (_) {
        // ignore invalid base URL
      }
    }
    urls.push(`cards/${slug}/media/${name}`);
    urls.push(`media/${name}`);
  }

  for (const url of [...new Set(urls)]) {
    const tex = await loadRawTexture(url);
    if (tex) return tex;
  }
  return null;
}

export function resetTrackedTargets() {
  trackedTargets.clear();
  clearPendingSwitch();
  clearLostGrace();
  arState.wristLockUntil = 0;
}

export function hideAllRoots() {
  if (arState.stage2SliderEl) arState.stage2SliderEl.hidden = true;
  arState.cards.forEach((card) => {
    if (card.rootEl && card.rootEl.object3D) card.rootEl.object3D.visible = false;
    if (card.mediaEl) card.mediaEl.setAttribute("visible", false);
    if (card.occluderEl) card.occluderEl.setAttribute("visible", false);
    if (card.stage1El) card.stage1El.setAttribute("visible", false);
    if (card.stage2TextEl) card.stage2TextEl.setAttribute("visible", false);
    if (card.stage3WorkEl) card.stage3WorkEl.setAttribute("visible", false);
    if (card.stage3TextEl) card.stage3TextEl.setAttribute("visible", false);
  });
}

// 計算第 1 張辨識圖的「名片隱形遮罩 ＋ 兩藍塊 ＋ 下滑三角形」位置
function layoutStage1(card) {
  const s = arState.settings;
  const cw = Number(s.cardWidth) > 0 ? Number(s.cardWidth) : 0.85;
  const ch = Number(s.cardHeight) > 0 ? Number(s.cardHeight) : 0.95;
  const cx = Number(s.cardOffsetX) || 0;
  const cy = Number(s.cardOffsetY) || 0;

  // 實體白色名片隱形遮罩（z = 0）
  card.occluderEl.setAttribute("width", cw);
  card.occluderEl.setAttribute("height", ch);
  card.occluderEl.setAttribute("position", `${cx} ${cy} 0`);

  // 右上角大藍塊（z = -0.002，壓在白色卡面後方，重疊處會被卡面切出 L 型缺口）
  const trW = cw * 0.42;
  const trH = ch * 0.18;
  const trX = cx + cw * 0.5 + trW * 0.12;
  const trY = cy + ch * 0.5 + trH * 0.15;
  card.topRightEl.setAttribute("width", trW);
  card.topRightEl.setAttribute("height", trH);
  card.topRightEl.setAttribute("position", `${trX} ${trY} -0.002`);

  // 左側細長藍條（z = 0.002，壓在白色卡面左緣前方）
  const lbW = cw * 0.46;
  const lbH = ch * 0.055;
  const lbX = cx - cw * 0.5 + lbW * 0.08;
  const lbY = cy + ch * 0.22;
  card.leftBarEl.setAttribute("width", lbW);
  card.leftBarEl.setAttribute("height", lbH);
  card.leftBarEl.setAttribute("position", `${lbX} ${lbY} 0.002`);

  // 中英文下滑提示牌（純黑框白字）
  const hintW = 0.48;
  const hintH = 0.165;
  const hintX = cx;
  const hintY = cy - ch * 0.5 + 0.04;
  card.slideHintEl.setAttribute("width", hintW);
  card.slideHintEl.setAttribute("height", hintH);
  card.slideHintEl.setAttribute("position", `${hintX} ${hintY} 0.004`);

  // 文字框後方偏下的半透明橫向藍條（左右延伸出去）
  const underlayW = hintW * 1.65;
  const underlayH = hintH * 0.72;
  const underlayY = hintY - hintH * 0.16;
  card.hintUnderlayEl.setAttribute("width", underlayW);
  card.hintUnderlayEl.setAttribute("height", underlayH);
  card.hintUnderlayEl.setAttribute("position", `${hintX} ${underlayY} 0.003`);

  // 下方顯眼倒三角形（向下彈跳時同步變半透明）
  const triX = cx;
  const triY = hintY - hintH * 0.5 - 0.095;
  card.triWrapEl.setAttribute("scale", "0.95 0.95 1");
  card.triWrapEl.setAttribute("position", `${triX} ${triY} 0.003`);
}

export function layoutCard(card, page, aspect) {
  const s = arState.settings;
  const maxBase = s.position === "center" ? 1.05 : 0.82;
  const maxHeight = s.position === "center" ? 1.05 : 0.58;

  let width = maxBase;
  let height = width / (aspect || 1);
  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspect;
  }
  width *= s.scale;
  height *= s.scale;

  let x = s.offsetXCm / CARD_W_CM;
  let y = s.offsetYCm / CARD_W_CM;
  let z = 0.001;

  if (s.occluder) {
    const cardW = Number(s.cardWidth) > 0 ? Number(s.cardWidth) : 1.18;
    const cardH = Number(s.cardHeight) > 0 ? Number(s.cardHeight) : 0.72;
    const cardX = Number(s.cardOffsetX) || 0;
    const cardY = Number(s.cardOffsetY) || 0;

    card.occluderEl.setAttribute("width", cardW);
    card.occluderEl.setAttribute("height", cardH);
    card.occluderEl.setAttribute("position", cardX + " " + cardY + " 0");

    const corner = s.peekCorner || "top-right";
    const peek = clamp(s.peekAmount !== undefined ? Number(s.peekAmount) : 0.35, 0.05, 0.95);

    if (corner.includes("right")) x += cardX + cardW / 2 + width * (peek - 0.5);
    else if (corner.includes("left")) x += cardX - cardW / 2 - width * (peek - 0.5);

    if (corner.includes("top")) y += cardY + cardH / 2 + height * (peek - 0.5);
    else if (corner.includes("bottom")) y += cardY - cardH / 2 - height * (peek - 0.5);

    z = -0.015;
  } else {
    const gap = s.gapCm / CARD_W_CM;
    const markerAspect = Number(page.markerAspect) > 0 ? Number(page.markerAspect) : CARD_H;
    const halfMarkerHeight = Math.max(CARD_H / 2, markerAspect / 2);

    if (s.position === "above") y += halfMarkerHeight + gap + height / 2;
    else if (s.position === "below") y -= halfMarkerHeight + gap + height / 2;
    else if (s.position === "left") x -= CARD_W / 2 + gap + width / 2;
    else if (s.position === "right") x += CARD_W / 2 + gap + width / 2;
  }

  card.rootEl.setAttribute("position", x + " " + y + " " + z);
  card.mediaEl.setAttribute("width", width);
  card.mediaEl.setAttribute("height", height);
  card.currentSize = { width, height };
}

export async function renderActivePage() {
  const page = arState.targets[arState.currentPage];
  const card = arState.activeCard;
  const token = ++arState.renderToken;
  stopActiveVideo();
  hideAllRoots();

  if (!page || !card) return;

  // 第 1 張辨識圖（index 0）：顯示純幾何藍方塊與下滑引導三角形
  if (arState.currentPage === 0 && card.stage1El) {
    closePanel();
    layoutStage1(card);
    card.occluderEl.setAttribute("visible", true);
    card.stage1El.setAttribute("visible", true);
    updateHud();
    return;
  }

  if (PANEL_TYPES.has(page.contentType)) {
    openPanel(arState.currentPage);
    updateHud();
    return;
  }

  closePanel();
  try {
    const media = await getPageMedia(page, arState.currentPage, arState.targets.length);
    if (token !== arState.renderToken || arState.sceneEl === null) return;
    card.currentMedia = media;
    layoutCard(card, page, media.aspect);
    if (card.mediaMesh) {
      card.mediaMesh.material.map = media.texture;
      card.mediaMesh.material.needsUpdate = true;
    }
    card.occluderEl.setAttribute("visible", Boolean(arState.settings.occluder));
    card.mediaEl.setAttribute("visible", true);

    if (arState.currentPage === 1 && card.stage2TextEl && card.currentSize) {
      card.stage2TextEl.setAttribute("width", card.currentSize.width);
      card.stage2TextEl.setAttribute("height", card.currentSize.height);
      if (typeof card.setStage2Skill === "function") card.setStage2Skill(0);
      card.stage2TextEl.setAttribute("visible", true);
      if (arState.stage2SliderEl) arState.stage2SliderEl.hidden = false;
      if (typeof arState.updateStage2Arc === "function") arState.updateStage2Arc(0);
    }

    if (arState.currentPage === 2 && card.stage3TextEl && card.currentSize) {
      if (card.stage3WorkEl) {
        card.stage3WorkEl.setAttribute("width", card.currentSize.width);
        card.stage3WorkEl.setAttribute("height", card.currentSize.height);
      }
      card.stage3TextEl.setAttribute("width", card.currentSize.width);
      card.stage3TextEl.setAttribute("height", card.currentSize.height);

      if (!card.stage3WorkTextures || card.stage3WorkTextures.filter(Boolean).length < 3) {
        const loaded = await Promise.all(
          ["A", "B", "C"].map((letter) => resolveStage3WorkTexture(page, media, letter))
        );
        if (token !== arState.renderToken || arState.sceneEl === null) return;
        card.stage3WorkTextures = loaded;
        if (!loaded.some(Boolean)) {
          toast("找不到 A.webp / B.webp / C.webp，請確認檔名放在 media 資料夾內。", 5200);
        }
      }

      if (typeof card.setStage3Work === "function") card.setStage3Work(0);
      card.stage3TextEl.setAttribute("visible", true);
      if (arState.stage2SliderEl) arState.stage2SliderEl.hidden = false;
      if (typeof arState.updateStage2Arc === "function") arState.updateStage2Arc(0);
    }

    card.rootEl.object3D.visible = true;
    if (page.contentType === "video" && page._video) {
      arState.activeVideo = page._video;
      page._video.muted = arState.videoMuted;
      page._video.play().catch(() => {
        toast("影片已載入；如果沒有自動播放，請點右下角的聲音按鈕。", 4200);
      });
    }
    updateHud();
  } catch (err) {
    console.error("[ID Card] 內容載入失敗", err);
    if (token !== arState.renderToken) return;
    toast("這一頁的內容載入失敗：" + (err.message || "請確認檔案格式。"), 5600);
    hideAllRoots();
    updateHud();
  }
}

function activateTarget(index) {
  arState.wristLockUntil = 0;
  arState.activeTarget = index;
  arState.activeCard = arState.cards[index] || null;
  arState.currentPage = clamp(index, 0, arState.targets.length - 1);
  arState.interactive = true;
  arState.everFound = true;
  renderActivePage();
  updateHud();
}

export function handleTargetFound(index) {
  if (arState.sceneEl === null) return;
  trackedTargets.add(index);

  // 目前這一階重新抓穩，取消任何隱藏或退回倒數
  if (index === arState.activeTarget) {
    clearLostGrace();
    clearPendingSwitch();
    return;
  }

  // 正在旋轉手腕切換 01 / 02 / 03 時，完全鎖定目前階段，絕不跳轉到其他階
  if (isWristLocked()) {
    clearPendingSwitch();
    return;
  }

  // 尚未鎖定任何階段時：
  // 只有「完全沒看到第 2~4 階」才鎖定第 1 階（id）；若已滑開看到第 2~4 階，確認 380ms 直接進該階
  if (!arState.interactive || arState.activeTarget === -1) {
    if (index === 0) {
      const opened = [...trackedTargets].filter((i) => i > 0);
      if (opened.length === 0) {
        clearPendingSwitch();
        activateTarget(0);
      }
      return;
    }
    if (pendingTargetIndex === index) return;
    clearPendingSwitch();
    pendingTargetIndex = index;
    pendingSwitchTimer = window.setTimeout(() => {
      pendingSwitchTimer = null;
      pendingTargetIndex = -1;
      if (!isWristLocked() && trackedTargets.has(index) && (!arState.interactive || arState.activeTarget <= 0)) {
        activateTarget(index);
      }
    }, 380);
    return;
  }

  // 目前停在第 1 階（id）時，只要滑開露出任何一階（第 2~4 階）並穩定維持 380ms，立刻脫離第 1 階
  if (arState.activeTarget === 0 && index > 0) {
    if (pendingTargetIndex === index) return;
    clearPendingSwitch();
    pendingTargetIndex = index;
    pendingSwitchTimer = window.setTimeout(() => {
      pendingSwitchTimer = null;
      pendingTargetIndex = -1;
      if (!isWristLocked() && trackedTargets.has(index) && arState.activeTarget === 0) {
        clearLostGrace();
        activateTarget(index);
      }
    }, 380);
    return;
  }

  // 已經在第 2~4 階時，忽略上方持續露出的第 1 階（ID Card.）
  if (arState.activeTarget > 0 && index === 0) {
    return;
  }

  // 只允許往相鄰階段切換（擋掉從第 2 階直接跳到第 4 階的誤判）
  if (Math.abs(index - arState.activeTarget) !== 1) {
    return;
  }

  // 在第 2~4 階之間切換時，必須連續穩定維持 850ms（且手腕保持水平未旋轉），過濾相似邊框造成的誤跳
  if (pendingTargetIndex === index) return;
  clearPendingSwitch();
  pendingTargetIndex = index;
  pendingSwitchTimer = window.setTimeout(() => {
    pendingSwitchTimer = null;
    pendingTargetIndex = -1;
    if (!isWristLocked() && trackedTargets.has(index) && arState.activeTarget !== index) {
      clearLostGrace();
      activateTarget(index);
    }
  }, 850);
}

export function handleTargetLost(index) {
  trackedTargets.delete(index);
  if (pendingTargetIndex === index) clearPendingSwitch();

  if (arState.activeTarget !== index) return;

  // 旋轉手腕時若因角度傾斜導致短暫追蹤閃失，延長緩衝至 1100ms 且絕不跳去別階
  const graceMs = isWristLocked() ? 1100 : 500;
  clearLostGrace();
  lostGraceTimer = window.setTimeout(() => {
    lostGraceTimer = null;
    if (trackedTargets.has(index) || arState.activeTarget !== index) return;

    // 若仍在轉腕鎖定期間，繼續維持目前畫面不切換
    if (isWristLocked()) return;

    // 確認目前階段真正離開後，優先切到畫面中還看得到的其他階段（例如推回第 1 階 id）
    if (trackedTargets.size > 0) {
      const opened = [...trackedTargets].filter((i) => i > 0);
      const nextTarget = opened.length > 0 ? Math.min(...opened) : 0;
      activateTarget(nextTarget);
      return;
    }

    clearPendingSwitch();
    arState.interactive = false;
    arState.activeTarget = -1;
    arState.renderToken++;
    stopActiveVideo();
    hideAllRoots();
    updateHud();
  }, graceMs);
}

export function goToPage(page) {
  if (!arState.interactive || !arState.targets.length) return;
  arState.wristLockUntil = 0;
  const total = arState.targets.length;
  arState.currentPage = ((page % total) + total) % total;
  renderActivePage();
  updateHud();
}

on("page:request", (page) => goToPage(page));