/**
 * 命定媒合所的所有內容資料。
 * 要改文案、碎片、設計師，都只改這個檔案。
 */

// 六種特質（順序也是平手時的排序）。
export const TAGS = ["創新", "分析", "行動", "合作", "冒險", "穩健"];

export const TAG_COLOR = {
  創新: "#ffd84a",
  分析: "#6ec6ff",
  行動: "#ff7a45",
  合作: "#ff8fc6",
  冒險: "#ff4d4d",
  穩健: "#8fd18a"
};

// 掃碼後的導入文字（手機和電視同時出現，一句一句）。
export const PRELUDE = [
  "人這一生，與許多人相逢，又與許多人別過。",
  "來來去去之間，\n真正懂你的人，卻寥寥無幾。",
  "或許是一位知你才情的夥伴，\n或許是一個願意與你同行的人。",
  "他未必遠在天邊，只是緣分未到。",
  "今日，就讓媒婆替你牽這一線。",
  "請雙手合十，閉上雙眼，\n在心中默念你的名字，\n與你想遇見的人。"
];

// 信物：觀眾的經歷在心裡變成的東西。tag＝這個經歷代表的特質（用來抽牌、配對）。
// unit：量詞。
export const TOKENS = {
  seed: { name: "種子", unit: "一顆", tag: "創新" },
  feather: { name: "羽毛", unit: "一根", tag: "冒險" },
  umbrella: { name: "傘", unit: "一把", tag: "穩健" },
  knife: { name: "刀", unit: "一把", tag: "分析" },
  mirror: { name: "碎鏡", unit: "一面", tag: "創新" },
  match: { name: "火柴", unit: "一根", tag: "行動" },
  key: { name: "鑰匙", unit: "一把", tag: "冒險" },
  flower: { name: "花", unit: "一朵", tag: "合作" },
  sun: { name: "朝陽", unit: "一輪", tag: "穩健" }
};

// 人生節點：每個節點三段沒有文字的像素小畫面（scene），觀眾選最像自己的一段。
// line：滑出去之後媒婆說的話（把畫面的意思說出來）。
export const NODES = [
  {
    name: "小時候",
    ask: "先從最早的時候說起吧。這三個畫面裡，哪一個，讓你心頭一緊？",
    opts: [
      { id: "rainWait", token: "seed", line: "等了很久的人，心裡會留下一塊地方，一直在等天亮。" },
      { id: "seawall", token: "feather", line: "你很早就學會一個人看海了……有些事，你比誰都放得下。" },
      { id: "umbrella", token: "umbrella", line: "雨再大，你也先替別人擋。這份心，到現在都還在。" }
    ]
  },
  {
    name: "關係",
    ask: "再往後一點……人與人之間的事。哪一幕，你到現在還記得？",
    opts: [
      { id: "cut", token: "knife", line: "那一下，斷得很乾脆吧。斷口還沒長好，碰了還會疼。" },
      { id: "crowd", token: "flower", line: "人這麼多，你卻一點也不怕。在人群裡，你反而開成了一朵花。" },
      { id: "crack", token: "mirror", line: "有一陣子，你不太敢看鏡子裡的自己，對吧。" }
    ]
  },
  {
    name: "現在",
    ask: "最後，看看現在的你。哪一個，最像此刻的你？",
    opts: [
      { id: "night", token: "match", line: "夜這麼深了，你心裡那團火，還沒打算熄。" },
      { id: "door", token: "key", line: "門後面是什麼你還不知道，可是你已經推開了。" },
      { id: "sunrise", token: "sun", line: "天要亮了，你也正要打開自己。你身上的光，會讓人想靠近。" }
    ]
  }
];

// 抽牌用的是雷諾曼牌（Lenormand，36 張）。每種特質對應一張意思相近的牌。
// no：牌的號碼　name：牌名　icon：牌面的圖（art.js drawLenormand）　meaning：牌義
// fortune：翻開時媒婆說的話　need／hope：你需要的貴人　ask：媒婆的提問（lack＝你缺這個、same＝你本來就是這樣）
export const CARD = {
  創新: {
    no: 16, name: "星星", icon: "stars", meaning: "希望・靈感・方向",
    fortune: "星星出來了。你心裡那個念頭，是對的。",
    need: "每天都有新點子的人", hope: "讓腦袋偶爾出去玩。",
    ask: { lack: "嗯……你最近是不是覺得每天都一樣，好像看不見方向？", same: "嗯……你腦袋裡的點子是不是多到做不完，卻找不到人懂你？" }
  },
  分析: {
    no: 26, name: "書", icon: "book", meaning: "知識・秘密・還沒翻開的答案",
    fortune: "書還沒翻開，答案其實早就寫在裡面了。",
    need: "能幫你踩煞車、先想清楚的人", hope: "慢一點，走得更遠。",
    ask: { lack: "嗯……你最近是不是覺得自己太衝動，常常做了才後悔？", same: "嗯……你是不是想得比別人多，常常覺得只有你在擔心？" }
  },
  行動: {
    no: 1, name: "騎士", icon: "rider", meaning: "消息・速度・新的開始",
    fortune: "有人騎著馬朝你來了，好消息不會等太久。",
    need: "說做就做、把計畫推出去的人", hope: "想好了，就出發。",
    ask: { lack: "嗯……你是不是想了很多，卻一直還沒開始？", same: "嗯……你是不是動作很快，常常嫌身邊的人太慢？" }
  },
  合作: {
    no: 18, name: "狗", icon: "dog", meaning: "忠誠・朋友・陪伴",
    fortune: "會有一個人，像狗一樣忠心地守在你身邊。",
    need: "會替大家著想、願意一起想的人", hope: "一個人走得快，一群人走得遠。",
    ask: { lack: "嗯……你是不是常常一個人把所有事情扛下來？", same: "嗯……你是不是總在照顧大家，卻沒有人照顧你？" }
  },
  冒險: {
    no: 3, name: "船", icon: "ship", meaning: "遠行・出發・遠方",
    fortune: "船已經靠岸了，就等你上船。",
    need: "敢跟你一起衝的人", hope: "去沒人去過的地方看看。",
    ask: { lack: "嗯……你是不是很久沒做讓自己心跳加速的事了？", same: "嗯……你是不是膽子很大，卻找不到人陪你衝？" }
  },
  穩健: {
    no: 35, name: "錨", icon: "anchor", meaning: "安定・長久・可靠",
    fortune: "錨放下去了，船才不會被浪打走。",
    need: "能讓你安心、守住底線的人", hope: "根扎穩了，才長得高。",
    ask: { lack: "嗯……你是不是覺得計畫一直在變，心裡不太踏實？", same: "嗯……你是不是一直在幫大家守住底線，有點累了？" }
  }
};
// 給畫面顯示用：「16・星星」
for (const c of Object.values(CARD)) c.star = `${c.no}・${c.name}`;

// 觀眾回答媒婆的問題。前兩個＝這張牌就是你的；最後一個＝換一張。
export const ANSWERS = ["被你說中了", "有一點", "完全不是"];

// 解面相時用的說法。
export const TRAIT_WORD = { 創新: "靈光", 分析: "心眼", 行動: "衝勁", 合作: "人情", 冒險: "火氣", 穩健: "定力" };
export const TRAIT_READ = {
  創新: "你的心裡有一片還沒長成的林子，什麼都可能冒出來。",
  分析: "你看人看事，總比別人多看一層，所以也比別人多累一點。",
  行動: "你是那種火一點就著的人，等不了，也不想等。",
  合作: "你心裡住著很多人，唯獨很少留位置給自己。",
  冒險: "你的心是往外飛的，關不住，也不該關。",
  穩健: "你像一座山，大家都靠著你，可是山也會累。"
};

const NUM = ["零", "一", "兩", "三", "四", "五"];
export const num = (n) => NUM[n] ?? String(n);

/**
 * 能被配到的設計師：只有我們組的三位組員。
 * marks：他自己選的三段經歷變成的信物（TOKENS 的 key）；wish：他想找的特質；
 * poem：選人時顯示的一句話；open：false 就不會被配到（今天不在場時關掉）。
 * ※ 名字和 poem 還是暫定的，請換成組員自己的。
 */
export const DESIGNERS = [
  { id: "A", name: "齊悅", nick: "文昌帝君天崩開局穿越拯救我的段考成績", marks: ["umbrella", "flower", "match"], wish: "合作", poem: "我習慣把大家顧好，想找一個也會顧著我、願意一起想的人。", open: true },
  { id: "B", name: "吳千佳", nick: "輕舟已撞大冰山", marks: ["feather", "knife", "key"], wish: "合作", poem: "我一個人走慣了，想找一個願意跟我一起想的人。", open: true },
  { id: "C", name: "孔奕寧", nick: "因禍得福巧克力", marks: ["seed", "mirror", "sun"], wish: "分析", poem: "我點子很多，卻常常想太多，想找一個幫我看清楚的人。", open: true }
];

// 選人時，媒婆依候選人的身分介紹。
export const CAND_INTRO = {
  need: "這位，就是你牌上說的那種人。",
  alike: "這位跟你很像，一拍即合。",
  wants: "這位……好像一直在看你。",
  other: "這位，緣分也不淺。"
};
