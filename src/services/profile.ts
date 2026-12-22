import { db } from "@/lib/supabase";
import { AppError, dbError, explainDb } from "@/lib/errors";
import { AVATAR_BUCKET } from "@/lib/avatar";
import { clearUrlCache } from "@/lib/signed-urls";

import { tr } from "@/lib/i18n/tr";
export async function updateDisplayName(userId: string, name: string) {
  const { data, error } = await db()
    .from("profiles")
    .update({ display_name: name, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (error) throw dbError(error);
  if (!data?.length) throw dbError({ message: tr("profile-view.6") });
}

/** Сохраняет день рождения (null убирает его). */
export async function updateBirthday(userId: string, birthday: string | null) {
  const { data, error } = await db()
    .from("profiles")
    .update({ birthday, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (error) {
    // 42501 — нет прав на колонку, 42703 и PGRST204 — колонки ещё нет: значит, миграция 044 в базе не выполнена
    if (/42501|42703|PGRST204|birthday|permission denied/i.test(`${error.code ?? ""} ${error.message}`)) {
      throw new AppError(tr("profile.1"));
    }
    throw dbError(error);
  }
  if (!data?.length) throw dbError({ message: tr("profile.2") });
}

/**
 * Загружает новое фото и привязывает его к профилю. Имя файла каждый раз новое,
 * поэтому партнёр сразу видит обновление, а браузер может кешировать надолго.
 * Если профиль обновить не удалось, загруженный файл убирается.
 */
export async function setAvatar(userId: string, image: Blob, previousPath: string | null) {
  const storage = db().storage.from(AVATAR_BUCKET);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;

  const { error: uploadError } = await storage.upload(path, image, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    const tooBig = /size|too large|exceed/i.test(uploadError.message);
    throw new AppError(tooBig ? tr("hero-photo.6") : tr("profile.3"));
  }

  const { data, error } = await db()
    .from("profiles")
    .update({ avatar_url: path, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (error || !data?.length) {
    await storage.remove([path]);
    throw new AppError(tr("profile.4"));
  }

  if (previousPath) await storage.remove([previousPath]); // старый файл не нужен; ошибка тут не критична
}

export async function removeAvatar(userId: string, currentPath: string | null) {
  const { data, error } = await db()
    .from("profiles")
    .update({ avatar_url: null, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (error || !data?.length) throw new AppError(tr("hero-photo.7"));
  if (currentPath) await db().storage.from(AVATAR_BUCKET).remove([currentPath]);
}

/**
 * Просит удалить аккаунт. Профиль замораживается, а окончательное удаление наступает через 100 дней:
 * до этого можно войти и восстановить его (restoreAccount). Партнёр остаётся в общем пространстве.
 */
export async function requestAccountDeletion() {
  const { error } = await db().rpc("request_account_deletion");
  if (error) throw dbError(error);
  clearUrlCache();
}

/** Возвращает профиль, помеченный на удаление. */
export async function restoreAccount() {
  const { error } = await db().rpc("restore_account");
  if (error) throw dbError(error);
}

/** Своё имя для партнёра (видно только вам). Пустое значение возвращает настоящее имя. */
export async function setPartnerAlias(userId: string, partnerId: string, alias: string | null) {
  const value = alias?.trim() ?? "";
  if (!value) {
    const { error } = await db().from("partner_aliases").delete().eq("user_id", userId).eq("partner_id", partnerId);
    if (error) throw explainDb(error, tr("profile.5"));
    return;
  }
  const { error } = await db().from("partner_aliases").upsert({ user_id: userId, partner_id: partnerId, alias: value, updated_at: new Date().toISOString() });
  if (error) throw explainDb(error, tr("profile.6"));
}
