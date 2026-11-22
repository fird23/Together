import { db } from "@/lib/supabase";
import { AppError } from "@/lib/errors";
import type { Goal } from "@/services/savings";

export type ProductPreview = { title: string | null; image: string | null; price: number | null; currency: string | null; problem: "not-rubles" | null; error?: string };

const OFFLINE = "Не удалось связаться с проверкой цен. Цену можно ввести вручную.";

/** Достаёт понятное сообщение из ответа серверной функции с кодом ошибки. */
async function failure(error: unknown): Promise<AppError> {
  const response = (error as { context?: Response } | null)?.context;
  if (response && typeof response.json === "function") {
    try { const body = await response.json(); if (typeof body?.error === "string") return new AppError(body.error); } catch { /* ответ не JSON */ }
  }
  return new AppError(OFFLINE);
}

/** Читает страницу товара на сервере: название, фото и цена в рублях (если магазин её публикует). */
export async function previewProduct(url: string): Promise<ProductPreview> {
  const { data, error } = await db().functions.invoke("price-check", { body: { url } });
  if (error) throw await failure(error);
  return data as ProductPreview;
}

/** Проверяет цену цели прямо сейчас. Бросает ошибку с понятным текстом, если цену получить не удалось. */
export async function refreshGoalPrice(goalId: string): Promise<void> {
  const { data, error } = await db().functions.invoke("price-check", { body: { goalId } });
  if (error) throw await failure(error);
  if (data && data.ok === false) throw new AppError(typeof data.error === "string" ? data.error : "Не удалось обновить цену.");
}

/** Подтверждение скачка цены: берём цену с сайта. */
export async function applyPendingPrice(goal: Goal): Promise<void> {
  if (goal.pending_price === null) return;
  const { error } = await db().from("savings_goals").update({ price: goal.pending_price, pending_price: null, price_error: null }).eq("id", goal.id);
  if (error) throw new AppError("Не удалось применить цену. Попробуйте ещё раз.");
}

/** Оставляем прежнюю цену, предложение с сайта отклоняем. */
export async function dismissPendingPrice(goalId: string): Promise<void> {
  const { error } = await db().from("savings_goals").update({ pending_price: null }).eq("id", goalId);
  if (error) throw new AppError("Не удалось сохранить выбор. Попробуйте ещё раз.");
}

export type PricePoint = { price: number; source: "manual" | "link"; seen_at: string };

export async function listPriceHistory(goalId: string, limit = 8): Promise<PricePoint[]> {
  const { data } = await db().from("savings_price_history").select("price,source,seen_at").eq("goal_id", goalId).order("seen_at", { ascending: false }).limit(limit);
  return (data ?? []).map((r) => ({ price: Number(r.price), source: r.source as PricePoint["source"], seen_at: r.seen_at as string }));
}
