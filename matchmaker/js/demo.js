// 讀電視的房號，讓右邊的模擬手機連上同一個房間；電視換房（重來）時手機也跟著換。
const tv = document.getElementById("tv");
const phone = document.getElementById("phone");
let room = "";
setInterval(() => {
  const r = tv.contentDocument?.getElementById("roomCode")?.textContent;
  if (r && r !== room) {
    room = r;
    phone.src = "phone.html?local&room=" + r;
  }
}, 500);
