/**
 * 展場網頁的所有內容。
 *
 * 之後要改文字、填各組作品名稱或網址、加老師介紹，
 * 只要改這個檔案，不用碰其他程式。改完存檔、重新整理就會更新。
 *
 * - 空字串代表「還沒有」：例如 url 是 "" 的組別會顯示「尚未公開」。
 * - booth 是攤位在地圖圖片上的位置（百分比），由平面圖自動量出來，不用改。
 */

export const EXPO = {
  title: "NOW [  ] HERE",
  titleEn: "From NOWHERE to NOW HERE.",
  tagline: "從未知走向當下，讓可能成為體驗。",
  subtitle: "國立臺北科技大學 互動設計系 113 級 期末專題成果展",
  openDate: "2027-01-07",        // 倒數用
  date: "2027/01/07（四）",
  time: "10:00–17:00（10:00 開幕）",
  place: "國立臺北科技大學 光華館 4 樓 400 教室",
  register: "線上預填表單報名",
  registerDeadline: "2027/01/04（一）23:59",
  organizer: "國立臺北科技大學 互動設計系 113 級（本地學士班＆國際學士班）",
  // 展覽介紹：精簡成兩句。完整版策展論述可以放在其他地方（例如 IG）。
  intro: [
    "以文字中的一個空格為起點，象徵從尚未定義的可能，走進真實的體驗。",
    "互動設計系 113 級 35 組學生，以「沉浸體驗」、「品牌互動」、「即玩遊戲」三大主題，展出一學期的專題成果。"
  ]
};

// 三大類別：顏色與地圖圖例一致。theme 是介紹文字裡對應的主題名稱，desc 是主題說明。
export const CATEGORIES = [
  {
    id: "interact", label: "互動類", en: "INTERACT", theme: "沉浸體驗", color: "#005da3",
    desc: "用身體、聲音與感測器走進作品裡。從感應裝置到空間投影，讓觀眾不只是看，而是成為作品的一部分。"
  },
  {
    id: "popup", label: "快閃店", en: "POP UP", theme: "品牌互動", color: "#e8e680",
    desc: "把品牌變成一場可以逛、可以玩的體驗。從識別、包裝到攤位互動，看品牌如何在短短幾分鐘內被記住。"
  },
  {
    id: "play", label: "遊戲類", en: "PLAY", theme: "即玩遊戲", color: "#d15b91",
    desc: "拿起來就能玩。桌遊、數位遊戲與實體互動裝置，在一局之內感受設計者安排的規則、節奏與驚喜。"
  }
];

// 觀展指南：依場地平面圖與活動資訊整理。
export const GUIDE = [
  { title: "從服務台旁入口進場", text: "依地上箭頭動線逛一圈。" },
  { title: "感應 NFC 認識作品", text: "手機背面輕觸攤位或組員的吊牌。" },
  { title: "17:00 閉幕頒獎", text: "歡迎留下來為同學加油。" }
];

export const SCHEDULE = [
  { time: "10:00", title: "開幕" },
  { time: "10:15–17:00", title: "展覽時間" },
  { time: "17:00", title: "閉幕／頒獎" }
];

// 評審與指導老師：之後可以補 role（例如「評審」「指導老師」）、intro（一段介紹）、photo（照片網址）。
export const PEOPLE = [
  { name: "韓秉軒", role: "", intro: "", photo: "" },
  { name: "宋兆祥", role: "", intro: "", photo: "" },
  { name: "王明道", role: "", intro: "", photo: "" },
  { name: "簡明哲", role: "", intro: "", photo: "" },
  { name: "鄭建文", role: "", intro: "", photo: "" }
];

// 35 組。name：作品名稱；url：該組網頁（有了才會變成可點的連結）。
export const GROUPS = [
  { id: 1, category: "play", name: "", url: "", booth: { x: 9.73, y: 40.87 } },
  { id: 2, category: "play", name: "", url: "", booth: { x: 28.96, y: 33.27 } },
  { id: 3, category: "play", name: "", url: "", booth: { x: 40.38, y: 40.32 } },
  { id: 4, category: "play", name: "", url: "", booth: { x: 40.38, y: 26.21 } },
  { id: 5, category: "play", name: "", url: "", booth: { x: 9.73, y: 76.1 } },
  { id: 6, category: "interact", name: "", url: "", booth: { x: 58.24, y: 38.56 } },
  { id: 7, category: "interact", name: "", url: "", booth: { x: 58.24, y: 12.11 } },
  { id: 8, category: "interact", name: "", url: "", booth: { x: 34.67, y: 19.16 } },
  { id: 9, category: "play", name: "", url: "", booth: { x: 9.73, y: 12.11 } },
  { id: 10, category: "play", name: "", url: "", booth: { x: 40.38, y: 33.27 } },
  { id: 11, category: "play", name: "", url: "", booth: { x: 9.73, y: 33.86 } },
  { id: 12, category: "popup", name: "", url: "", booth: { x: 44.29, y: 86.68 } },
  { id: 13, category: "popup", name: "", url: "", booth: { x: 58.3, y: 59.68 } },
  { id: 14, category: "popup", name: "", url: "", booth: { x: 28.96, y: 68.5 } },
  { id: 15, category: "popup", name: "", url: "", booth: { x: 40.38, y: 68.5 } },
  { id: 16, category: "play", name: "", url: "", booth: { x: 9.73, y: 69.08 } },
  { id: 17, category: "interact", name: "", url: "", booth: { x: 40.38, y: 47.34 } },
  { id: 18, category: "interact", name: "ID Card", url: "", booth: { x: 40.38, y: 54.39 } },
  { id: 19, category: "interact", name: "", url: "", booth: { x: 58.24, y: 24.45 } },
  { id: 20, category: "interact", name: "", url: "", booth: { x: 58.24, y: 45.57 } },
  { id: 21, category: "popup", name: "", url: "", booth: { x: 28.96, y: 61.44 } },
  { id: 22, category: "popup", name: "", url: "", booth: { x: 55.71, y: 86.68 } },
  { id: 23, category: "play", name: "", url: "", booth: { x: 9.73, y: 47.92 } },
  { id: 24, category: "play", name: "", url: "", booth: { x: 18.63, y: 86.68 } },
  { id: 25, category: "play", name: "", url: "", booth: { x: 30.05, y: 86.68 } },
  { id: 26, category: "play", name: "", url: "", booth: { x: 9.73, y: 54.98 } },
  { id: 27, category: "play", name: "", url: "", booth: { x: 9.73, y: 62.03 } },
  { id: 28, category: "play", name: "", url: "", booth: { x: 28.96, y: 47.37 } },
  { id: 29, category: "play", name: "", url: "", booth: { x: 9.73, y: 26.8 } },
  { id: 30, category: "play", name: "", url: "", booth: { x: 28.96, y: 26.21 } },
  { id: 31, category: "play", name: "", url: "", booth: { x: 28.96, y: 40.32 } },
  { id: 32, category: "play", name: "", url: "", booth: { x: 28.96, y: 54.39 } },
  { id: 33, category: "interact", name: "", url: "", booth: { x: 58.24, y: 52.63 } },
  { id: 34, category: "interact", name: "", url: "", booth: { x: 40.38, y: 61.44 } },
  { id: 35, category: "interact", name: "", url: "", booth: { x: 58.24, y: 31.5 } },
];
