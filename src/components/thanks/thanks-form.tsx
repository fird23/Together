"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { CreditCard, Heart, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNativeApp } from "@/lib/native";
import { openExternalUrl } from "@/lib/external-link";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { COMMENT_MAX, THANKS_MAX, THANKS_MIN, THANKS_PRESETS, YOOMONEY_ACTION, YOOMONEY_WALLET, amountReceived, parseAmount, quickpayFields, quickpayUrl, type PayMethod } from "@/lib/thanks";
import { cn } from "@/utils/cn";

import { tr, currentLocale } from "@/lib/i18n/tr";
const noopSubscribe = () => () => {};
const rub = (n: number) => `${new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 0 }).format(Math.round(n))} ₽`;

/**
 * Форма благодарности: сумма (быстрый выбор или любая), способ оплаты и переход на защищённую страницу ЮMoney.
 * В браузере форма уходит на ЮMoney обычным POST, как описано в их документации. Данные карты на этом сайте не вводятся.
 */
export function ThanksForm() {
  const [preset, setPreset] = useState<number | null>(300);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState<PayMethod>("AC");
  const [touched, setTouched] = useState(false);
  const [comment, setComment] = useState("");
  const { status } = useWorkspace();

  const amount = custom.trim() ? parseAmount(custom) : preset;
  const invalid = touched && amount === null;
  // Адрес сайта известен только в браузере; на сервере пусто, поэтому разметка при загрузке совпадает
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  // После оплаты вошедшего человека возвращаем на главную приложения, остальных на эту страницу
  const successUrl = origin ? `${origin}${status === "ready" ? "/dashboard?thanks=1" : "/thanks?paid=1"}` : undefined;
  const fields = amount ? quickpayFields(YOOMONEY_WALLET, amount, method, successUrl, comment) : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    setTouched(true);
    if (!fields) { event.preventDefault(); return; }
    // В приложении Android форму отправить нельзя, поэтому открываем платёжную страницу в браузере телефона
    if (isNativeApp()) { event.preventDefault(); void openExternalUrl(quickpayUrl(fields)); }
  }

  return (
    <form method="POST" action={YOOMONEY_ACTION} onSubmit={submit} noValidate className="rounded-3xl bg-paper p-5 shadow-card ring-1 ring-sand-200 sm:p-7">
      {fields && Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}

      <fieldset>
        <legend className="text-sm font-semibold">{tr("thanks-form.1")}</legend>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {THANKS_PRESETS.map((value) => {
            const on = !custom.trim() && preset === value;
            return (
              <button key={value} type="button" aria-pressed={on} onClick={() => { setPreset(value); setCustom(""); }}
                className={cn("h-12 rounded-control text-base font-semibold ring-1 transition", on ? "bg-accent-600 text-on-accent ring-accent-600" : "bg-milk text-ink ring-sand-300 hover:ring-accent-400")}>
                {rub(value)}
              </button>
            );
          })}
        </div>
        <label className="mt-3 block">
          <span className="text-sm text-ink-soft">{tr("thanks-form.2", { THANKS_MIN, v: new Intl.NumberFormat(currentLocale()).format(THANKS_MAX) })}</span>
          <div className="relative mt-1.5">
            <input
              inputMode="numeric" autoComplete="off" placeholder={tr("thanks-form.3")} value={custom}
              onChange={(e) => { setCustom(e.target.value); setTouched(false); }}
              aria-invalid={invalid} aria-describedby={invalid ? "thanks-error" : undefined}
              className="h-12 w-full rounded-control bg-milk px-4 pr-10 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true">₽</span>
          </div>
        </label>
        {invalid && <p id="thanks-error" role="alert" className="mt-2 text-sm text-danger">{tr("thanks-form.4", { THANKS_MIN, v: new Intl.NumberFormat(currentLocale()).format(THANKS_MAX) })}</p>}
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">{tr("thanks-form.5")}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {([["AC", tr("thanks-form.6"), CreditCard], ["PC", tr("thanks-form.7"), Wallet]] as const).map(([value, label, Icon]) => (
            <label key={value} className={cn("flex cursor-pointer items-center gap-3 rounded-control px-4 py-3 ring-1 transition", method === value ? "bg-accent-50 ring-2 ring-accent-600" : "bg-milk ring-sand-300 hover:ring-accent-400")}>
              <input type="radio" aria-label={label} checked={method === value} onChange={() => setMethod(value)} className="sr-only" />
              <Icon className="size-5 text-accent-700" aria-hidden />
              <span className="font-medium">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="text-sm font-semibold">{tr("goal-detail.23")} <span className="font-normal text-ink-faint">{tr("calendar-event-modal.24")}</span></span>
        <input
          type="text" maxLength={COMMENT_MAX} autoComplete="off" placeholder={tr("thanks-form.8")} value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="mt-1.5 h-12 w-full rounded-control bg-milk px-4 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600"
        />
        <span className="mt-1 flex justify-between text-xs text-ink-faint">
          <span>{tr("thanks-form.9")}</span>
          <span aria-hidden="true">{comment.length}/{COMMENT_MAX}</span>
        </span>
      </label>

      <Button type="submit" size="lg" fullWidth className="mt-7">
        <Heart className="size-5" aria-hidden /> {amount ? tr("thanks-form.10", { v: rub(amount) }) : tr("about-app.18")}
      </Button>
      {amount && <p className="mt-2 text-center text-xs text-ink-faint">{tr("thanks-form.11", { v: rub(amountReceived(amount, method)) })}</p>}

      <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <span>{tr("thanks-form.12")}</span>
      </p>
    </form>
  );
}
