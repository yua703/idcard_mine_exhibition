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

// 拼臉的五個部位，依序出現。
export const PARTS = [
  { id: "top", name: "頭頂" },
  { id: "brow", name: "眉毛" },
  { id: "eye", name: "眼睛" },
  { id: "nose", name: "鼻子" },
  { id: "mouth", name: "嘴巴" }
];

// 碎片：每個部位 3 片，各對應一種特質。
// meaning：手機上碎片下面的小字。quip：貼上去時媒婆的吐槽。
export const FRAGMENTS = [
  { id: "antenna", part: "top", name: "天線頭", tag: "創新", meaning: "腦中一直收到新訊號", quip: "頭上長天線？你是不是常常半夜突然想到點子？" },
  { id: "helmet", part: "top", name: "安全帽頭", tag: "穩健", meaning: "先保護好，再出發", quip: "戴安全帽來相親，小心得很喔。" },
  { id: "flag", part: "top", name: "插旗頭", tag: "行動", meaning: "想到就插旗開工", quip: "頭上插旗！想到就要馬上做的那種人吧？" },

  { id: "ruler", part: "brow", name: "尺規眉", tag: "分析", meaning: "凡事量過才算數", quip: "眉毛還有刻度…你連吵架都要先量一下嗎？" },
  { id: "bolt", part: "brow", name: "閃電眉", tag: "冒險", meaning: "說挑戰就挑戰", quip: "閃電眉，一挑眉就要出事了。" },
  { id: "unibrow", part: "brow", name: "牽手眉", tag: "合作", meaning: "左右兩邊要手牽手", quip: "兩條眉毛牽在一起，你很怕落單吧？" },

  { id: "magnifier", part: "eye", name: "放大鏡眼", tag: "分析", meaning: "細節逃不過我的眼", quip: "放大鏡眼！我臉上的痣你也看到了吧…" },
  { id: "flame", part: "eye", name: "火焰眼", tag: "冒險", meaning: "眼裡有火，想燒出新路", quip: "火焰眼？脾氣不小喔。" },
  { id: "bulb", part: "eye", name: "燈泡眼", tag: "創新", meaning: "一眨眼就是一個點子", quip: "燈泡眼，難怪你一看我就亮了。" },

  { id: "shield", part: "nose", name: "盾牌鼻", tag: "穩健", meaning: "風險我先擋下來", quip: "盾牌鼻，什麼壞事都先幫大家擋著。" },
  { id: "engine", part: "nose", name: "引擎鼻", tag: "行動", meaning: "一聞到機會就發動", quip: "鼻子在冒煙！引擎已經發動了是不是？" },
  { id: "heart", part: "nose", name: "愛心鼻", tag: "合作", meaning: "聞得到大家的心情", quip: "愛心鼻，你一定很會照顧人。" },

  { id: "rainbow", part: "mouth", name: "彩虹嘴", tag: "創新", meaning: "一開口就天馬行空", quip: "嘴裡吐彩虹，講話很會畫大餅吧？" },
  { id: "shark", part: "mouth", name: "鯊魚嘴", tag: "冒險", meaning: "敢咬下沒人敢碰的", quip: "鯊魚嘴！你是不是什麼都敢咬一口？" },
  { id: "megaphone", part: "mouth", name: "大聲公嘴", tag: "合作", meaning: "有話就找大家一起說", quip: "大聲公嘴，開會一定是你在喊集合。" }
];

export const FRAGMENT = Object.fromEntries(FRAGMENTS.map((f) => [f.id, f]));

// 一張牌：貴人（真正用來配對）、運勢（看你最多的特質）、期許（跟貴人搭配）。
export const CARD = {
  創新: { star: "靈光星", need: "每天都有新點子的人", hope: "讓腦袋偶爾出去玩。", fortune: "你腦中點子正旺，但常常一個都沒做完。" },
  分析: { star: "明鏡星", need: "能幫你踩煞車、先想清楚的人", hope: "慢一點，走得更遠。", fortune: "你看得很清楚，但想太久，機會會溜走。" },
  行動: { star: "疾風星", need: "說做就做、把計畫推出去的人", hope: "想好了，就出發。", fortune: "你衝勁正旺，但容易一頭撞上牆。" },
  合作: { star: "同心星", need: "會替大家著想、願意一起想的人", hope: "一個人走得快，一群人走得遠。", fortune: "你人緣很好，但常常為了大家忘了自己。" },
  冒險: { star: "流火星", need: "敢跟你一起衝的人", hope: "去沒人去過的地方看看。", fortune: "你膽子很大，但身邊的人有點跟不上。" },
  穩健: { star: "磐石星", need: "能讓你安心、守住底線的人", hope: "根扎穩了，才長得高。", fortune: "你走得很穩，但太久沒有冒險了。" }
};

// 解面相時用的說法。
export const TRAIT_WORD = { 創新: "靈光", 分析: "心眼", 行動: "衝勁", 合作: "人情", 冒險: "火氣", 穩健: "定力" };
export const TRAIT_READ = {
  創新: "你是那種洗澡洗到一半會衝出來寫點子的人吧？",
  分析: "你是那種買個東西要比價三天的人吧？",
  行動: "你是先衝了再說的人吧？",
  合作: "你是那種團購一定會幫大家揪的人吧？",
  冒險: "你是那種看到「禁止進入」反而想進去的人吧？",
  穩健: "你是那種出門一定帶傘的人吧？"
};

const NUM = ["零", "一", "兩", "三", "四", "五"];
export const num = (n) => NUM[n] ?? String(n);

/**
 * 設計師（目前是假資料）。
 * face：他自己拼的五片碎片；wish：他想找的特質；
 * poem：意願籤詩，選人時顯示；open：false 就不會被配到（今天不在場、不想被配對時關掉）。
 */
export const DESIGNERS = [
  { id: "A", name: "八月", face: ["antenna", "bolt", "bulb", "engine", "shark"], wish: "合作", poem: "我點子很多，想找一個開會時會問「大家覺得呢？」的人。", open: true },
  { id: "B", name: "無千佳", face: ["helmet", "ruler", "magnifier", "shield", "megaphone"], wish: "冒險", poem: "我太會踩煞車了，想找一個會拉著我往前衝的人。", open: true },
  { id: "C", name: "七月", face: ["flag", "bolt", "flame", "engine", "shark"], wish: "分析", poem: "我衝很快，需要一個敢叫我停下來想一想的人。", open: true },
  { id: "D", name: "無百佳", face: ["antenna", "unibrow", "bulb", "heart", "rainbow"], wish: "行動", poem: "我們想很多，缺一個說做就做、不會一直開會的人。", open: true },
  { id: "E", name: "孔二檸", face: ["flag", "ruler", "magnifier", "shield", "megaphone"], wish: "創新", poem: "我每天照表操課，想遇到一個腦洞很大的人。", open: true },
  { id: "F", name: "孔一檸", face: ["helmet", "unibrow", "magnifier", "heart", "megaphone"], wish: "行動", poem: "我計畫做了一大堆，想找一個能真的推出去的人。", open: true }
];

// 選人時，媒婆依候選人的身分介紹。
export const CAND_INTRO = {
  need: "這位，就是你牌上說的那種人。",
  alike: "這位跟你很像，一拍即合。",
  wants: "這位……好像一直在看你。",
  other: "這位，緣分也不淺。"
};
