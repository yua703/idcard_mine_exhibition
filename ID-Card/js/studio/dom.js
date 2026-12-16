/**
 * 製作端 DOM 參照。缺任何一個元素就在載入時 throw，讓錯誤早點浮現。
 * tests/structure.test.js 會檢查這裡的每個 id 都存在於 index.html（製作端）。
 */
function byId(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing required element #" + id);
  return el;
}

export const studioDom = {
  // 01 照片與基本資料
  photoDrop: byId("photoDrop"),
  photoInput: byId("photoInput"),
  photoPreview: byId("photoPreview"),
  photoEmpty: byId("photoEmpty"),
  photoRemove: byId("photoRemove"),
  profileName: byId("profileName"),
  profileTitle: byId("profileTitle"),
  profileCompany: byId("profileCompany"),

  // 02 自我介紹與擅長
  profileBio: byId("profileBio"),
  bioCount: byId("bioCount"),
  skillList: byId("skillList"),
  skillInput: byId("skillInput"),

  // 03 聯絡方式
  profilePhone: byId("profilePhone"),
  profileEmail: byId("profileEmail"),
  profileWebsite: byId("profileWebsite"),
  socialList: byId("socialList"),

  // 編輯／預覽分頁
  tabEdit: byId("tabEdit"),
  tabPreview: byId("tabPreview"),
  editPane: byId("editPane"),
  previewPane: byId("previewPane"),

  // 預覽與操作列
  previewCard: byId("previewCard"),
  saveState: byId("saveState"),
  saveBtn: byId("saveBtn"),
  publishBtn: byId("publishBtn"),

  // 登入關卡與主要編輯畫面
  gate: byId("gate"),
  gateChecking: byId("gateChecking"),
  gateStep: byId("gateStep"),
  gateForm: byId("gateForm"),
  app: byId("app"),

  // 04 專屬網址與帳號
  accountPanel: byId("accountPanel"),
  newPassword: byId("newPassword"),
  setPasswordBtn: byId("setPasswordBtn"),
  accountEmail: byId("accountEmail"),
  accountUrl: byId("accountUrl"),
  accountLocalWarn: byId("accountLocalWarn"),
  accountCopy: byId("accountCopy"),
  accountOpen: byId("accountOpen"),
  signOutBtn: byId("signOutBtn"),
  signInEmail: byId("signInEmail"),
  signInPassword: byId("signInPassword"),
  signInBtn: byId("signInBtn"),
  signUpBtn: byId("signUpBtn"),
  magicLinkBtn: byId("magicLinkBtn"),
  signInStatus: byId("signInStatus"),

  // 發布完成面板
  shareOverlay: byId("shareOverlay"),
  shareClose: byId("shareClose"),
  shareUrl: byId("shareUrl"),
  shareLocalWarn: byId("shareLocalWarn"),
  shareCopy: byId("shareCopy"),
  shareOpen: byId("shareOpen"),
  shareQr: byId("shareQr"),
  shareQrDownload: byId("shareQrDownload")
};
