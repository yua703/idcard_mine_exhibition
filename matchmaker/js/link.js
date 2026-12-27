/**
 * 手機 ↔ 電視 即時連線。
 *
 * 用 Supabase Realtime 的 broadcast 頻道：不需要建資料表，訊息不會存進資料庫。
 * 同一台電腦的不同分頁（demo.html）另外走 BroadcastChannel，沒網路也能測。
 * 網址加 ?local 就只走本機，不連 Supabase。
 */
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

let client = null;
function getClient() {
  if (client) return client;
  if (!window.supabase?.createClient) return null;
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 30 } }
  });
  return client;
}

export function openLink(room, role, onMessage, onStatus = () => {}) {
  const name = "matchmaker-" + room;
  const seen = new Set();
  const handle = (msg) => {
    if (!msg || msg.from === role || seen.has(msg._mid)) return;
    seen.add(msg._mid);
    if (seen.size > 500) seen.clear();
    onMessage(msg);
  };

  const bc = "BroadcastChannel" in window ? new BroadcastChannel(name) : null;
  if (bc) bc.onmessage = (e) => handle(e.data);

  let channel = null;
  const local = new URLSearchParams(location.search).has("local");
  const c = local ? null : getClient();
  if (c) {
    channel = c.channel(name, { config: { broadcast: { self: false, ack: false } } });
    channel.on("broadcast", { event: "m" }, ({ payload }) => handle(payload));
    channel.subscribe((status) => onStatus(status));
  } else {
    onStatus(local ? "LOCAL" : "NO_SUPABASE");
  }

  return {
    send(msg) {
      const full = { ...msg, from: role, _mid: Math.random().toString(36).slice(2) + Date.now().toString(36) };
      bc?.postMessage(full);
      channel?.send({ type: "broadcast", event: "m", payload: full });
    },
    close() {
      bc?.close();
      if (channel) c.removeChannel(channel);
    }
  };
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function newRoom() {
  let s = "";
  for (let i = 0; i < 5; i += 1) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}
