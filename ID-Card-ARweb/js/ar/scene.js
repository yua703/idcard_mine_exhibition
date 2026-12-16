/**
- AR 場景的建立、追蹤事件與拆除。
 */
import { TRACKING } from "../config.js";
import { arState } from "./state.js";
import { arDom } from "./dom.js";
import { handleTargetFound, handleTargetLost, resetTrackedTargets } from "./content.js";
import { updateHud } from "./hud.js";
import { toast } from "../shared/toast.js";

if (window.AFRAME) {
  window.AFRAME.registerComponent("billboard-content", {
    tick: function () {
      const scene = this.el.sceneEl;
      const camera = scene && scene.camera;
      if (!camera || !this.el.object3D.parent) return;
      const THREE = window.AFRAME.THREE;
      const parentQ = new THREE.Quaternion();
      const camQ = new THREE.Quaternion();
      this.el.object3D.parent.getWorldQuaternion(parentQ);
      camera.getWorldQuaternion(camQ);
      this.el.object3D.quaternion.copy(parentQ.invert().multiply(camQ));
    }
  });

  // 在畫面渲染前（tick）接管 MindAR 矩陣：允許 ±24° 自然貼合桌面斜度，並用自適應死區消除鏡頭微震
  window.AFRAME.registerComponent("flat-planar-anchor", {
    init: function () {
      const THREE = window.AFRAME.THREE;
      this.rawPos = new THREE.Vector3();
      this.rawQuat = new THREE.Quaternion();
      this.rawScale = new THREE.Vector3();
      this.clampedQuat = new THREE.Quaternion();
      this.tmpEuler = new THREE.Euler(0, 0, 0, "ZYX");

      this.smoothPos = new THREE.Vector3();
      this.smoothQuat = new THREE.Quaternion();
      this.smoothScale = new THREE.Vector3(1, 1, 1);
      this.initialized = false;
      this.el.__planarDeg = 0;
    },
    tick: function () {
      const obj = this.el.object3D;
      if (!obj.visible) {
        this.initialized = false;
        return;
      }

      obj.matrix.decompose(this.rawPos, this.rawQuat, this.rawScale);

      // 用 ZYX 順序拆解：保留 Z 軸平面旋轉，將 X/Y 前後左右傾角限制在 ±0.42 rad（約 ±24°）內
      // 既能貼合實體卡片的傾斜透視，又不會整片往後翻倒
      this.tmpEuler.setFromQuaternion(this.rawQuat, "ZYX");
      const maxTilt = 0.42;
      this.tmpEuler.x = Math.max(-maxTilt, Math.min(maxTilt, this.tmpEuler.x));
      this.tmpEuler.y = Math.max(-maxTilt, Math.min(maxTilt, this.tmpEuler.y));
      this.clampedQuat.setFromEuler(this.tmpEuler);

      if (!this.initialized) {
        this.smoothPos.copy(this.rawPos);
        this.smoothQuat.copy(this.clampedQuat);
        this.smoothScale.setScalar(this.rawScale.x);
        this.initialized = true;
      } else {
        const posDist = this.rawPos.distanceTo(this.smoothPos);
        const angleDist = this.clampedQuat.angleTo(this.smoothQuat);
        const scaleDiff = Math.abs(this.rawScale.x - this.smoothScale.x);

        // 靜止死區：手沒動時用極低權重（0.035）吸收相機雜訊；真正移動或轉腕時平滑跟上（0.32）
        const isTremor = posDist < 0.012 && angleDist < 0.03 && scaleDiff < 0.012;
        const alpha = isTremor ? 0.035 : 0.32;

        this.smoothPos.lerp(this.rawPos, alpha);
        this.smoothQuat.slerp(this.clampedQuat, alpha);
        const nextS = this.smoothScale.x + (this.rawScale.x - this.smoothScale.x) * alpha;
        this.smoothScale.setScalar(nextS);
      }

      // 輸出平面旋轉角給第二階手腕滑塊使用
      this.tmpEuler.setFromQuaternion(this.smoothQuat, "ZYX");
      this.el.__planarDeg = -this.tmpEuler.z * (180 / Math.PI);

      obj.matrix.compose(this.smoothPos, this.smoothQuat, this.smoothScale);
      obj.updateMatrixWorld(true);
    }
  });

  // 讀取已平面化的 2D 旋轉角 (0°~32°)，驅動右上角四分之一圓弧滑塊並切換第 2 / 第 3 階內容
  window.AFRAME.registerComponent("wrist-twist-switcher", {
    init: function () {
      this.currentIdx = 0;
      this.lastProgress = -1;
      this.lastPage = -1;
    },
    tick: function () {
      if ((arState.currentPage !== 1 && arState.currentPage !== 2) || !arState.interactive) return;
      const card = arState.cards[arState.currentPage];
      if (!card) return;
      if (arState.currentPage === 1 && !card.stage2Textures) return;
      if (arState.currentPage === 2 && !card.stage3Textures) return;

      if (this.lastPage !== arState.currentPage) {
        this.lastPage = arState.currentPage;
        this.currentIdx = arState.currentPage === 1 ? (card.activeSkill || 0) : (card.activeWork || 0);
        this.lastProgress = -1;
      }

      const planarDeg = this.el.__planarDeg || 0;
      if (Math.abs(planarDeg) > 90) return;

      // 只要手腕旋轉超過 5°，就鎖死目前階段 900ms，防止傾斜時誤跳到其他階
      if (Math.abs(planarDeg) > 5) {
        arState.wristLockUntil = Date.now() + 900;
      }

      const clampedDeg = Math.min(32, Math.max(0, planarDeg));
      const progress = clampedDeg / 32;

      if (typeof arState.updateStage2Arc === "function" && Math.abs(progress - this.lastProgress) > 0.01) {
        this.lastProgress = progress;
        arState.updateStage2Arc(progress);
      }

      let nextIdx = this.currentIdx;
      if (clampedDeg < 9.5) nextIdx = 0;
      else if (clampedDeg >= 11 && clampedDeg < 21) nextIdx = 1;
      else if (clampedDeg >= 22.5) nextIdx = 2;

      if (nextIdx !== this.currentIdx) {
        this.currentIdx = nextIdx;
        if (arState.currentPage === 1 && typeof card.setStage2Skill === "function") {
          card.setStage2Skill(nextIdx);
        } else if (arState.currentPage === 2 && typeof card.setStage3Work === "function") {
          card.setStage3Work(nextIdx);
        }
      }
    }
  });
}

export function mountArScene(imageTargetSrc) {
  resetTrackedTargets();

  const sceneEl = document.createElement("a-scene");
  sceneEl.setAttribute("embedded", "");
  sceneEl.setAttribute("loading-screen", { enabled: false });
  sceneEl.setAttribute("vr-mode-ui", { enabled: false });
  sceneEl.setAttribute("device-orientation-permission-ui", { enabled: false });

  // 恢復原本的同時追蹤上限 2：停在第 2 階時兩個名額會被第 1、2 階佔滿，從源頭堵住第 3、4 階誤判
  const track = TRACKING[arState.settings.stability] || TRACKING.stable;
  sceneEl.setAttribute("mindar-image", {
    imageTargetSrc,
    maxTrack: Math.min(2, Math.max(1, arState.targets.length)),
    autoStart: true,
    uiLoading: "no",
    uiScanning: "no",
    uiError: "no",
    filterMinCF: 0.0001,
    filterBeta: 0.004,
    missTolerance: track.missTolerance,
    warmupTolerance: track.warmupTolerance
  });
  const cameraEl = document.createElement("a-camera");
  cameraEl.setAttribute("position", "0 0 0");
  cameraEl.setAttribute("look-controls", { enabled: false });
  cameraEl.setAttribute("wasd-controls", { enabled: false });
  sceneEl.appendChild(cameraEl);

  const cards = [];
  arState.targets.forEach((target, index) => {
    const anchorEl = document.createElement("a-entity");
    anchorEl.setAttribute("mindar-image-target", { targetIndex: index });
    anchorEl.setAttribute("flat-planar-anchor", "");

    // 隱形遮罩：貼齊實體名片（z = 0），只寫入深度不畫顏色，用來遮住藏在名片後方的 AR 方塊
    const occluderEl = document.createElement("a-plane");
    occluderEl.setAttribute("position", "0 0 0");
    occluderEl.setAttribute("material", "shader: flat; side: double; colorWrite: false");
    occluderEl.setAttribute("visible", false);

    // 第 1 張辨識圖專用幾何造型（嚴格使用指定 8 色）
    let stage1El = null;
    let topRightEl = null;
    let leftBarEl = null;
    let hintUnderlayEl = null;
    let triWrapEl = null;
    let triAnimEl = null;
    let triOutlineEl = null;
    let triangleEl = null;
    let slideHintEl = null;
    let slideHintTexture = null;

    if (index === 0) {
      stage1El = document.createElement("a-entity");
      stage1El.setAttribute("visible", false);

      // 1. 右上角大藍塊（z = -0.002，壓在白色卡面後方）
      topRightEl = document.createElement("a-plane");
      topRightEl.setAttribute("material", "shader: flat; side: double; color: #0000FF");

      // 2. 左側細長藍條（z = 0.002，疊在白色卡面左緣前方）
      leftBarEl = document.createElement("a-plane");
      leftBarEl.setAttribute("material", "shader: flat; side: double; color: #0000FF");

      // 3. 文字框後方偏下的半透明橫向藍條（#0000FF）
      hintUnderlayEl = document.createElement("a-plane");
      hintUnderlayEl.setAttribute("material", "shader: flat; side: double; color: #0000FF; transparent: true; opacity: 0.45");

      // 4. 中英文下滑提示牌（純 #0A0A0A 黑底、#FFFFFF 主字與細框、#AAA9A6 英文副標）
      const hintCanvas = document.createElement("canvas");
      hintCanvas.width = 512;
      hintCanvas.height = 168;
      const ctx = hintCanvas.getContext("2d");

      ctx.fillStyle = "#0A0A0A";
      ctx.fillRect(0, 0, 512, 168);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, 507, 163);

      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 50px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
      ctx.fillText("向上推開", 256, 62);
      ctx.fillStyle = "#AAA9A6";
      ctx.font = "700 26px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("PUSH UP", 256, 122);

      if (window.AFRAME && window.AFRAME.THREE) {
        slideHintTexture = new window.AFRAME.THREE.CanvasTexture(hintCanvas);
        if ("colorSpace" in slideHintTexture) {
          slideHintTexture.colorSpace = window.AFRAME.THREE.SRGBColorSpace;
        }
        slideHintTexture.needsUpdate = true;
      }

      slideHintEl = document.createElement("a-plane");
      slideHintEl.setAttribute("material", "shader: flat; side: double; transparent: true");

      // 5. 下方倒三角形（往下移動時同步淡出至半透明，強化引導感）
      triWrapEl = document.createElement("a-entity");
      triAnimEl = document.createElement("a-entity");
      triAnimEl.setAttribute(
        "animation",
        "property: object3D.position.y; from: 0; to: -0.065; dir: alternate; dur: 650; loop: true; easing: easeInOutSine"
      );

      triOutlineEl = document.createElement("a-triangle");
      triOutlineEl.setAttribute("vertex-a", "0 -0.185 -0.0005");
      triOutlineEl.setAttribute("vertex-b", "-0.175 0.095 -0.0005");
      triOutlineEl.setAttribute("vertex-c", "0.175 0.095 -0.0005");
      triOutlineEl.setAttribute("material", "shader: flat; side: double; color: #FFFFFF; transparent: true; opacity: 1");
      triOutlineEl.setAttribute(
        "animation__fade",
        "property: material.opacity; from: 1; to: 0.35; dir: alternate; dur: 650; loop: true; easing: easeInOutSine"
      );

      triangleEl = document.createElement("a-triangle");
      triangleEl.setAttribute("vertex-a", "0 -0.155 0");
      triangleEl.setAttribute("vertex-b", "-0.145 0.078 0");
      triangleEl.setAttribute("vertex-c", "0.145 0.078 0");
      triangleEl.setAttribute("material", "shader: flat; side: double; color: #0000FF; transparent: true; opacity: 1");
      triangleEl.setAttribute(
        "animation__fade",
        "property: material.opacity; from: 1; to: 0.35; dir: alternate; dur: 650; loop: true; easing: easeInOutSine"
      );

      triAnimEl.appendChild(triOutlineEl);
      triAnimEl.appendChild(triangleEl);
      triWrapEl.appendChild(triAnimEl);

      stage1El.appendChild(topRightEl);
      stage1El.appendChild(leftBarEl);
      stage1El.appendChild(hintUnderlayEl);
      stage1El.appendChild(slideHintEl);
      stage1El.appendChild(triWrapEl);
      anchorEl.appendChild(stage1El);
    }

    // 第 2 張辨識圖（About Me）專用：左藍區 01~03 ＋ 右黑框核心能力文字（嚴格使用指定 8 色）
    let stage2TextEl = null;
    let stage2Textures = null;

    if (index === 1) {
      anchorEl.setAttribute("wrist-twist-switcher", "");

      const skills = [
        {
          num: "01",
          tag: "CAPABILITY 01",
          title: "實體與數位整合",
          en: "Phygital Interaction",
          lines: ["結合紙本機構與瀏覽器 AR，", "設計直覺的空間互動體驗。"]
        },
        {
          num: "02",
          tag: "CAPABILITY 02",
          title: "介面與設計系統",
          en: "UI/UX & Grid Systems",
          lines: ["擅長高對比視覺層級、網格", "排版與模組化元件規範。"]
        },
        {
          num: "03",
          tag: "CAPABILITY 03",
          title: "前端動態原型",
          en: "Frontend Prototyping",
          lines: ["運用 HTML / CSS / JS 與", "WebGL 快速實作互動網頁。"]
        }
      ];

      stage2Textures = skills.map((item) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext("2d");

        // 1. 左側藍底區域（對齊底圖左側藍色塊位置）
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 124px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(item.num, 195, 675);

        ctx.fillStyle = "#ECEBE6";
        ctx.font = "700 24px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(`${item.num} / 03`, 195, 785);

        ctx.fillStyle = "#E2E1DC";
        ctx.font = "600 21px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        ctx.fillText("轉動手腕切換", 195, 832);

        // 2. 右側黑框區域（往下對齊黑框內部，避開上方「核心能力」標題列）
        const leftX = 368;
        ctx.textAlign = "left";

        // 藍色編號標籤
        ctx.fillStyle = "#0000FF";
        ctx.fillRect(leftX, 588, 215, 40);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(item.tag, leftX + 16, 608);

        // 中文主標題
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 48px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        ctx.fillText(item.title, leftX, 676);

        // 英文副標題
        ctx.fillStyle = "#AAA9A6";
        ctx.font = "600 25px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(item.en, leftX, 724);

        // 深灰分隔線
        ctx.fillStyle = "#303030";
        ctx.fillRect(leftX, 754, 560, 3);

        // 能力說明內文
        ctx.fillStyle = "#ECEBE6";
        ctx.font = "500 31px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        item.lines.forEach((line, i) => {
          ctx.fillText(line, leftX, 806 + i * 46);
        });

        if (window.AFRAME && window.AFRAME.THREE) {
          const tex = new window.AFRAME.THREE.CanvasTexture(canvas);
          if ("colorSpace" in tex) tex.colorSpace = window.AFRAME.THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          return tex;
        }
        return null;
      });

      stage2TextEl = document.createElement("a-plane");
      stage2TextEl.setAttribute("position", "0 0 0.002");
      stage2TextEl.setAttribute("material", "shader: flat; side: double; transparent: true");
      stage2TextEl.setAttribute("visible", false);
    }

    // 第 3 張辨識圖（作品集 po.webp）專用：右側 A/B/C 作品圖層 ＋ 左側黑框 01~03 與灰框介紹
    let stage3WorkEl = null;
    let stage3TextEl = null;
    let stage3Textures = null;

    if (index === 2) {
      anchorEl.setAttribute("wrist-twist-switcher", "");

      const works = [
        {
          num: "01",
          title: "WebAR 互動名片",
          lines: ["結合紙本機構與 WebAR，", "將平面名片延伸為多層次", "空間互動資訊介面。"]
        },
        {
          num: "02",
          title: "極簡視覺識別",
          lines: ["以幾何色塊與網格系統", "為核心，建立高對比度的", "跨載具品牌視覺規範。"]
        },
        {
          num: "03",
          title: "空間介面實驗",
          lines: ["探索二維平面與擴增實境", "之間的動態轉場與手勢", "直覺操作體驗設計。"]
        }
      ];

      stage3Textures = works.map((item) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext("2d");

        // 1. 左側上方純黑框區域（對齊 po.webp 黑框：x 18~416, y 340~475）
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 84px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(item.num, 122, 410);

        ctx.textAlign = "left";
        ctx.fillStyle = "#AAA9A6";
        ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(`${item.num} / 03`, 204, 392);

        ctx.fillStyle = "#ECEBE6";
        ctx.font = "600 20px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        ctx.fillText("↻ 轉動手腕切換", 204, 428);

        // 2. 左側下方深灰框區域（對齊 po.webp 灰框：x 18~416, y 475~701）
        const leftX = 38;
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 34px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        ctx.fillText(item.title, leftX, 516);

        // 藍色重點短線
        ctx.fillStyle = "#0000FF";
        ctx.fillRect(leftX, 540, 56, 4);

        // 作品介紹內文
        ctx.fillStyle = "#ECEBE6";
        ctx.font = "500 25px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif";
        item.lines.forEach((line, i) => {
          ctx.fillText(line, leftX, 574 + i * 34);
        });

        if (window.AFRAME && window.AFRAME.THREE) {
          const tex = new window.AFRAME.THREE.CanvasTexture(canvas);
          if ("colorSpace" in tex) tex.colorSpace = window.AFRAME.THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          return tex;
        }
        return null;
      });

      stage3WorkEl = document.createElement("a-plane");
      stage3WorkEl.setAttribute("position", "0 0 0.002");
      stage3WorkEl.setAttribute("material", "shader: flat; side: double; color: #ffffff; transparent: true; opacity: 1");
      stage3WorkEl.setAttribute("visible", false);

      stage3TextEl = document.createElement("a-plane");
      stage3TextEl.setAttribute("position", "0 0 0.004");
      stage3TextEl.setAttribute("material", "shader: flat; side: double; transparent: true");
      stage3TextEl.setAttribute("visible", false);
    }

    const rootEl = document.createElement("a-entity");
    rootEl.setAttribute("position", "0 0 0");
    if (arState.settings.orientation === "billboard") rootEl.setAttribute("billboard-content", "");
    rootEl.setAttribute("visible", false);

    const mediaEl = document.createElement("a-plane");
    mediaEl.setAttribute("width", 0.82);
    mediaEl.setAttribute("height", 0.41);
    mediaEl.setAttribute("material", "shader: flat; side: double; color: #ffffff; transparent: true; opacity: 1");
    mediaEl.setAttribute("visible", false);

    rootEl.appendChild(mediaEl);
    if (stage2TextEl) rootEl.appendChild(stage2TextEl);
    if (stage3WorkEl) rootEl.appendChild(stage3WorkEl);
    if (stage3TextEl) rootEl.appendChild(stage3TextEl);
    anchorEl.appendChild(occluderEl);
    anchorEl.appendChild(rootEl);
    sceneEl.appendChild(anchorEl);

    const syncStageBtns = (safeIdx) => {
      if (!arState.stage2Btns) return;
      arState.stage2Btns.forEach((btn, i) => {
        const active = i === safeIdx;
        btn.style.background = active ? "#0000FF" : "#0A0A0A";
        btn.style.color = active ? "#FFFFFF" : "#AAA9A6";
        btn.style.borderColor = active ? "#FFFFFF" : "#303030";
      });
    };

    const card = {
      index,
      target,
      anchorEl,
      occluderEl,
      stage1El,
      topRightEl,
      leftBarEl,
      hintUnderlayEl,
      triWrapEl,
      slideHintEl,
      stage2TextEl,
      stage2Textures,
      activeSkill: 0,
      setStage2Skill(skillIdx) {
        if (!this.stage2Textures || !this.stage2TextEl) return;
        const safeIdx = ((skillIdx % this.stage2Textures.length) + this.stage2Textures.length) % this.stage2Textures.length;
        this.activeSkill = safeIdx;
        const m = this.stage2TextEl.getObject3D("mesh");
        if (m && this.stage2Textures[safeIdx]) {
          m.material.map = this.stage2Textures[safeIdx];
          m.material.toneMapped = false;
          m.material.needsUpdate = true;
        }
        syncStageBtns(safeIdx);
      },
      stage3WorkEl,
      stage3TextEl,
      stage3Textures,
      stage3WorkTextures: [],
      activeWork: 0,
      setStage3Work(workIdx) {
        if (!this.stage3Textures || !this.stage3TextEl) return;
        const safeIdx = ((workIdx % this.stage3Textures.length) + this.stage3Textures.length) % this.stage3Textures.length;
        this.activeWork = safeIdx;
        const textMesh = this.stage3TextEl.getObject3D("mesh");
        if (textMesh && this.stage3Textures[safeIdx]) {
          textMesh.material.map = this.stage3Textures[safeIdx];
          textMesh.material.toneMapped = false;
          textMesh.material.needsUpdate = true;
        }
        if (this.stage3WorkEl) {
          const workMesh = this.stage3WorkEl.getObject3D("mesh");
          const workTex = this.stage3WorkTextures && this.stage3WorkTextures[safeIdx];
          if (workMesh && workTex) {
            workMesh.material.map = workTex;
            workMesh.material.toneMapped = false;
            workMesh.material.needsUpdate = true;
            this.stage3WorkEl.setAttribute("visible", true);
          } else {
            this.stage3WorkEl.setAttribute("visible", false);
          }
        }
        syncStageBtns(safeIdx);
      },
      rootEl,
      mediaEl,
      occluderMesh: null,
      mediaMesh: null
    };

    const attach = () => {
      const occluderMesh = occluderEl.getObject3D("mesh");
      const mediaMesh = mediaEl.getObject3D("mesh");

      if (occluderMesh) {
        card.occluderMesh = occluderMesh;
        occluderMesh.frustumCulled = false;
        occluderMesh.renderOrder = -1;
        occluderMesh.material.colorWrite = false;
        occluderMesh.material.depthWrite = true;
        occluderMesh.material.depthTest = true;
      }
      if (mediaMesh) {
        card.mediaMesh = mediaMesh;
        mediaMesh.frustumCulled = false;
        mediaMesh.renderOrder = 1;
        mediaMesh.material.toneMapped = false;
        if (card.currentMedia && card.currentMedia.texture) {
          mediaMesh.material.map = card.currentMedia.texture;
          mediaMesh.material.needsUpdate = true;
        }
      }
      [topRightEl, leftBarEl, hintUnderlayEl, triOutlineEl, triangleEl, slideHintEl].forEach((el) => {
        const m = el && el.getObject3D("mesh");
        if (m) {
          m.frustumCulled = false;
          if (el === slideHintEl || el === triangleEl) m.renderOrder = 3;
          else if (el === hintUnderlayEl || el === triOutlineEl) m.renderOrder = 2;
          else m.renderOrder = 1;

          if (el === slideHintEl && slideHintTexture) {
            m.material.map = slideHintTexture;
            m.material.toneMapped = false;
            m.material.needsUpdate = true;
          }
        }
      });
    };

    const origAttach = attach;
    const fullAttach = () => {
      origAttach();
      if (stage2TextEl) {
        const m = stage2TextEl.getObject3D("mesh");
        if (m) {
          m.frustumCulled = false;
          m.renderOrder = 2;
          card.setStage2Skill(card.activeSkill);
        }
      }
      if (stage3WorkEl) {
        const m = stage3WorkEl.getObject3D("mesh");
        if (m) {
          m.frustumCulled = false;
          m.renderOrder = 2;
          m.material.toneMapped = false;
          card.setStage3Work(card.activeWork);
        }
      }
      if (stage3TextEl) {
        const m = stage3TextEl.getObject3D("mesh");
        if (m) {
          m.frustumCulled = false;
          m.renderOrder = 3;
          card.setStage3Work(card.activeWork);
        }
      }
    };

    [occluderEl, mediaEl, topRightEl, leftBarEl, hintUnderlayEl, triOutlineEl, triangleEl, slideHintEl, stage2TextEl, stage3WorkEl, stage3TextEl].filter(Boolean).forEach((el) => {
      el.addEventListener("object3dset", (event) => {
        if (event.detail && event.detail.type === "mesh") fullAttach();
      });
      el.addEventListener("loaded", fullAttach);
    });

    anchorEl.addEventListener("targetFound", () => {
      if (arState.sceneEl === sceneEl) handleTargetFound(index);
    });
    anchorEl.addEventListener("targetLost", () => {
      if (arState.sceneEl === sceneEl) handleTargetLost(index);
    });

    cards.push(card);
  });

  sceneEl.addEventListener("renderstart", () => {
    const renderer = sceneEl.renderer;
    const max = renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 1;
    arState.targets.forEach((target) => {
      const textures = [target._textTexture, target._imageTexture, target._videoTexture].filter(Boolean);
      textures.forEach((texture) => {
        texture.anisotropy = Math.min(8, max || 1);
        texture.needsUpdate = true;
      });
    });
  }, { once: true });

  sceneEl.addEventListener("arReady", () => {
    if (arState.sceneEl !== sceneEl) return;
    arState.sceneReady = true;
    arState.cameraError = false;
    window.clearTimeout(arState.readyTimer);
    arDom.errorPanel.hidden = true;
    updateHud();
    if (typeof arState.onReady === "function") arState.onReady();
    toast("相機已啟動，將鏡頭對準卡蓋圖案。", 3600);
  });

  sceneEl.addEventListener("arError", (event) => {
    if (arState.sceneEl !== sceneEl) return;
    console.error("[ID Card] 相機錯誤", event && event.detail);
    window.clearTimeout(arState.readyTimer);
    arState.sceneReady = false;
    arState.cameraError = true;
    arState.interactive = false;
    arState.activeTarget = -1;
    arState.activeCard = null;
    arDom.errorPanel.hidden = false;
    updateHud();
    if (typeof arState.onError === "function") arState.onError(event);
  });

  // 建立右上角「四分之一圓弧旋轉滑塊軌道」（嚴格使用指定 8 色，不設 inline display 讓 hidden 屬性自然生效）
  const sliderWrap = document.createElement("div");
  sliderWrap.hidden = true;
  Object.assign(sliderWrap.style, {
    position: "fixed",
    right: "14px",
    top: "64px",
    width: "124px",
    height: "124px",
    zIndex: "30",
    background: "#0A0A0A",
    border: "2px solid #ECEBE6",
    pointerEvents: "auto"
  });

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 124 124");
  Object.assign(svg.style, {
    width: "100%",
    height: "100%",
    display: "block"
  });

  // 四分之一圓弧軌道（圓心 22,102、半徑 72，從上方 12 點鐘方向順時針延伸至 3 點鐘方向）
  const arcLen = 113.1;
  const bgArc = document.createElementNS(svgNS, "path");
  bgArc.setAttribute("d", "M 22 30 A 72 72 0 0 1 94 102");
  bgArc.setAttribute("fill", "none");
  bgArc.setAttribute("stroke", "#303030");
  bgArc.setAttribute("stroke-width", "8");
  bgArc.setAttribute("stroke-linecap", "butt");

  const activeArc = document.createElementNS(svgNS, "path");
  activeArc.setAttribute("d", "M 22 30 A 72 72 0 0 1 94 102");
  activeArc.setAttribute("fill", "none");
  activeArc.setAttribute("stroke", "#0000FF");
  activeArc.setAttribute("stroke-width", "8");
  activeArc.setAttribute("stroke-linecap", "butt");
  activeArc.setAttribute("stroke-dasharray", String(arcLen));
  activeArc.setAttribute("stroke-dashoffset", String(arcLen));

  // 沿著四分之一圓弧滑動的藍色指示圓點
  const knob = document.createElementNS(svgNS, "circle");
  knob.setAttribute("cx", "22");
  knob.setAttribute("cy", "30");
  knob.setAttribute("r", "7");
  knob.setAttribute("fill", "#0000FF");
  knob.setAttribute("stroke", "#FFFFFF");
  knob.setAttribute("stroke-width", "2.5");

  svg.appendChild(bgArc);
  svg.appendChild(activeArc);
  svg.appendChild(knob);
  sliderWrap.appendChild(svg);

  // 左下角旋轉方向提示字
  const turnLabel = document.createElement("div");
  turnLabel.textContent = "↻ TURN";
  Object.assign(turnLabel.style, {
    position: "absolute",
    left: "8px",
    bottom: "6px",
    color: "#AAA9A6",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontWeight: "700",
    fontSize: "10px",
    letterSpacing: "0.06em",
    pointerEvents: "none"
  });
  sliderWrap.appendChild(turnLabel);

  const updateStage2Arc = (progress) => {
    const p = Math.min(1, Math.max(0, progress));
    activeArc.setAttribute("stroke-dashoffset", String(arcLen * (1 - p)));
    const theta = -Math.PI / 2 + p * (Math.PI / 2);
    knob.setAttribute("cx", (22 + 72 * Math.cos(theta)).toFixed(1));
    knob.setAttribute("cy", (102 + 72 * Math.sin(theta)).toFixed(1));
  };

  // 沿著四分之一圓弧外緣配置 01（上）、02（中斜）、03（右下）三個可點擊節點
  const nodeCoords = [
    { left: "10px", top: "6px", p: 0 },
    { left: "75px", top: "28px", p: 0.5 },
    { left: "88px", top: "88px", p: 1 }
  ];

  const btns = ["01", "02", "03"].map((label, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    Object.assign(btn.style, {
      position: "absolute",
      left: nodeCoords[idx].left,
      top: nodeCoords[idx].top,
      width: "26px",
      height: "20px",
      border: idx === 0 ? "1.5px solid #FFFFFF" : "1.5px solid #303030",
      background: idx === 0 ? "#0000FF" : "#0A0A0A",
      color: idx === 0 ? "#FFFFFF" : "#AAA9A6",
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      fontWeight: "800",
      fontSize: "11px",
      lineHeight: "1",
      cursor: "pointer",
      padding: "0"
    });
    btn.addEventListener("click", () => {
      arState.wristLockUntil = Date.now() + 1200;
      if (arState.currentPage === 1) {
        const card2 = arState.cards[1];
        if (card2 && typeof card2.setStage2Skill === "function") {
          card2.setStage2Skill(idx);
          updateStage2Arc(nodeCoords[idx].p);
        }
      } else if (arState.currentPage === 2) {
        const card3 = arState.cards[2];
        if (card3 && typeof card3.setStage3Work === "function") {
          card3.setStage3Work(idx);
          updateStage2Arc(nodeCoords[idx].p);
        }
      }
    });
    sliderWrap.appendChild(btn);
    return btn;
  });

  arState.stage2SliderEl = sliderWrap;
  arState.updateStage2Arc = updateStage2Arc;
  arState.stage2Btns = btns;
  arState.cards = cards;
  arState.sceneEl = sceneEl;
  arState.sceneReady = false;
  arDom.arRoot.replaceChildren(sceneEl, sliderWrap);

  const applyResizeGuard = () => {
    const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
    if (!system || system.__resizeGuarded || typeof system._resize !== "function") return;
    const original = system._resize;
    system.__resizeGuarded = true;
    system._resize = function () {
      if (!this.video || !this.video.videoWidth || !this.controller) return;
      return original.apply(this, arguments);
    };
  };
  applyResizeGuard();
  sceneEl.addEventListener("loaded", applyResizeGuard, { once: true });
  window.setTimeout(applyResizeGuard, 0);

  arState.readyTimer = window.setTimeout(() => {
    if (arState.sceneEl !== sceneEl || arState.sceneReady || arState.cameraError) return;
    arState.cameraError = true;
    toast("相機啟動較慢，請檢查權限或返回後重試。", 5200);
    arDom.errorPanel.hidden = false;
    updateHud();
    if (typeof arState.onError === "function") {
      arState.onError(new Error("相機啟動逾時"));
    }
  }, 22000);
}

export function teardownScene() {
  resetTrackedTargets();
  const sceneEl = arState.sceneEl;
  if (!sceneEl) { arDom.arRoot.replaceChildren(); return; }
  const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
  if (system) {
    try {
      if (system.video) {
        const video = system.video;
        try { video.pause(); } catch (err) { /* noop */ }
        if (video.srcObject) {
          video.srcObject.getTracks().forEach((track) => track.stop());
          video.srcObject = null;
        }
        if (video.parentNode) video.parentNode.removeChild(video);
        system.video = null;
      }
    } catch (err) { console.warn("[ID Card] 停止相機失敗", err); }
    try { if (system.controller) system.controller.dispose(); } catch (err) { /* noop */ }
    system.stop = function () {};
  }
  try { if (sceneEl.parentNode) sceneEl.parentNode.removeChild(sceneEl); } catch (err) { /* noop */ }
  arDom.arRoot.replaceChildren();
}