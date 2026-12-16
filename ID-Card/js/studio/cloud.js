/**
 * 雲端存檔與發布（Supabase）。
 *
 * 沿用原本的資料表與 Storage，不需要改資料庫結構：
 * - `cards.profile`：草稿（個人資料 + 草稿照片路徑 photoPath）。
 * - Storage `{userId}/draft/photo.jpg`：草稿照片，只有本人讀得到。
 * - 發布時把照片複製成 `{userId}/published/{version}/photo.jpg`（公開），
 *   並在 `card_versions` 寫一份不可變的快照；觀看端只讀最新快照。
 *
 * 所以草稿可以一直改，已發布的頁面不會在別人看的時候變動，
 * 要等你再按一次「發布」才更新。
 */
import { getClient } from "../shared/supabase.js";
import { normalizeProfile } from "../shared/profile.js";

const BUCKET = "card-assets";
const NO_CLOUD = "雲端服務未載入，請重新整理頁面。";

function client() {
  const c = getClient();
  if (!c) throw new Error(NO_CLOUD);
  return c;
}

function fail(prefix, error) {
  return new Error(prefix + "：" + (error && error.message ? error.message : "未知錯誤"));
}

/** 草稿照片的路徑。 */
export function draftPhotoPath(userId) {
  return userId + "/draft/photo.jpg";
}

/** 已發布照片的路徑。 */
export function publishedPhotoPath(userId, version) {
  return userId + "/published/" + version + "/photo.jpg";
}

/**
 * 要寫進 `cards` 的資料列。
 * 原本 AR 用的 targets / settings / mind_path 一律清空，舊資料不會殘留。
 *
 * @param {{ profile: object, photoPath: string|null }} options
 */
export function toCardRow({ profile, photoPath }) {
  return {
    profile: Object.assign(normalizeProfile(profile), { photoPath: photoPath || null }),
    settings: {},
    targets: [],
    mind_path: null,
    signature: null
  };
}

/**
 * 發布用的公開快照。觀看端的 `normalizeManifest()` 讀的就是這個格式。
 *
 * @param {{ profile: object, photoUrl: string }} options
 */
export function toManifest({ profile, photoUrl }) {
  return {
    version: 2,
    kind: "profile",
    profile: normalizeProfile(profile),
    photo: photoUrl || ""
  };
}

async function upload(path, blob) {
  const { error } = await client().storage.from(BUCKET)
    .upload(path, blob, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
  if (error) throw fail("上傳照片失敗", error);
}

async function download(path) {
  const { data, error } = await client().storage.from(BUCKET).download(path);
  if (error) {
    if (/not\s*found|404|400/i.test(error.message || "")) return null;
    throw fail("下載照片失敗", error);
  }
  return data;
}

function publicUrl(path) {
  return client().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * 儲存草稿。照片只在有變動時才上傳或刪除。
 *
 * @param {{ userId: string, profile: object, photoBlob: Blob|null, photoDirty: boolean }} options
 */
export async function saveDraft({ userId, profile, photoBlob, photoDirty }) {
  const path = draftPhotoPath(userId);
  if (photoDirty) {
    if (photoBlob) {
      await upload(path, photoBlob);
    } else {
      // 移除照片：刪不掉也不影響，因為資料列會把 photoPath 清空。
      await client().storage.from(BUCKET).remove([path]).catch(() => {});
    }
  }
  const row = toCardRow({ profile, photoPath: photoBlob ? path : null });
  const { error } = await client().from("cards").upsert(
    Object.assign({ user_id: userId, updated_at: new Date().toISOString() }, row),
    { onConflict: "user_id" }
  );
  if (error) throw fail("儲存草稿失敗", error);
}

/**
 * 讀取草稿；沒有草稿回 null。
 * 舊的 AR 名片資料列也讀得進來：只會用到 profile 裡相容的欄位。
 *
 * @param {string} userId
 * @returns {Promise<null|{ profile: object, photoBlob: Blob|null }>}
 */
export async function loadDraft(userId) {
  const { data: row, error } = await client().from("cards").select("profile").eq("user_id", userId).maybeSingle();
  if (error) throw fail("讀取草稿失敗", error);
  if (!row) return null;
  const stored = row.profile || {};
  const photoBlob = typeof stored.photoPath === "string" && stored.photoPath ? await download(stored.photoPath) : null;
  return { profile: normalizeProfile(stored), photoBlob };
}

/**
 * 取得（必要時建立）自己的 profile 列與固定不變的 8 碼名片代碼，
 * 以及目前已發布到第幾版。
 *
 * @param {string} userId
 * @returns {Promise<{ cardCode: string, publishedVersion: number }>}
 */
export async function getMyCard(userId) {
  const { data, error } = await client().rpc("ensure_profile");
  if (error) throw fail("取得名片代碼失敗", error);
  const me = Array.isArray(data) ? data[0] : data;
  if (!me) throw new Error("取得名片代碼失敗：沒有回傳資料。");

  let publishedVersion = 0;
  const { data: card } = await client().from("cards").select("published_version_id")
    .eq("user_id", userId).maybeSingle();
  if (card && card.published_version_id) {
    const { data: version } = await client().from("card_versions").select("version")
      .eq("id", card.published_version_id).maybeSingle();
    publishedVersion = version ? version.version : 0;
  }
  return { cardCode: me.card_code, publishedVersion };
}

/**
 * 發布：先存草稿，再把照片與資料寫成新的公開版本。
 *
 * @param {{ userId: string, profile: object, photoBlob: Blob|null, photoDirty: boolean }} options
 * @returns {Promise<{ version: number }>}
 */
export async function publishProfile({ userId, profile, photoBlob, photoDirty }) {
  await saveDraft({ userId, profile, photoBlob, photoDirty });

  const { data: card, error: cardError } = await client().from("cards").select("id").eq("user_id", userId).maybeSingle();
  if (cardError || !card) throw fail("讀取名片失敗", cardError || { message: "找不到草稿" });

  const { data: latest, error: versionError } = await client().from("card_versions").select("version")
    .eq("card_id", card.id).order("version", { ascending: false }).limit(1).maybeSingle();
  if (versionError) throw fail("讀取版本失敗", versionError);
  const version = (latest ? latest.version : 0) + 1;

  let photoUrl = "";
  if (photoBlob) {
    const path = publishedPhotoPath(userId, version);
    await upload(path, photoBlob);
    photoUrl = publicUrl(path);
  }

  const { data: inserted, error: insertError } = await client().from("card_versions")
    .insert({ card_id: card.id, version, manifest: toManifest({ profile, photoUrl }), published_at: new Date().toISOString() })
    .select("id, version").single();
  if (insertError) throw fail("寫入版本失敗", insertError);

  const { error: updateError } = await client().from("cards").update({ published_version_id: inserted.id }).eq("id", card.id);
  if (updateError) throw fail("更新發布狀態失敗", updateError);

  return { version: inserted.version };
}
