"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { CreditCard, Heart, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNativeApp } from "@/lib/native";
import { openExternalUrl } from "@/lib/external-link";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { COMMENT_MAX, THANKS_MAX, THANKS_MIN, THANKS_PRESETS, YOOMONEY_ACTION, YOOMONEY_WALLET, amountReceived, parseAmount, quickpayFields, quickpayUrl, type PayMethod } from "@/lib/thanks";
import { cn } from "@/utils/cn";

const noopSubscribe = () => () => {};
const rub = (n: number) => `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n))} ₽`;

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
        <legend className="text-sm font-semibold">Сумма</legend>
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
          <span className="text-sm text-ink-soft">Или любая другая сумма, от {THANKS_MIN} до {new Intl.NumberFormat("ru-RU").format(THANKS_MAX)} ₽</span>
          <div className="relative mt-1.5">
            <input
              inputMode="numeric" autoComplete="off" placeholder="Например, 250" value={custom}
              onChange={(e) => { setCustom(e.target.value); setTouched(false); }}
              aria-invalid={invalid} aria-describedby={invalid ? "thanks-error" : undefined}
              className="h-12 w-full rounded-control bg-milk px-4 pr-10 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true">₽</span>
          </div>
        </label>
        {invalid && <p id="thanks-error" role="alert" className="mt-2 text-sm text-danger">Введите сумму целыми рублями от {THANKS_MIN} до {new Intl.NumberFormat("ru-RU").format(THANKS_MAX)}.</p>}
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold">Чем платить</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {([["AC", "Банковской картой", CreditCard], ["PC", "Кошельком ЮMoney", Wallet]] as const).map(([value, label, Icon]) => (
            <label key={value} className={cn("flex cursor-pointer items-center gap-3 rounded-control px-4 py-3 ring-1 transition", method === value ? "bg-accent-50 ring-2 ring-accent-600" : "bg-milk ring-sand-300 hover:ring-accent-400")}>
              <input type="radio" aria-label={label} checked={method === value} onChange={() => setMethod(value)} className="sr-only" />
              <Icon className="size-5 text-accent-700" aria-hidden />
              <span className="font-medium">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="text-sm font-semibold">Комментарий <span className="font-normal text-ink-faint">(необязательно)</span></span>
        <input
          type="text" maxLength={COMMENT_MAX} autoComplete="off" placeholder="Пара тёплых слов автору" value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="mt-1.5 h-12 w-full rounded-control bg-milk px-4 text-base ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-accent-600"
        />
        <span className="mt-1 flex justify-between text-xs text-ink-faint">
          <span>Уходит вместе с переводом как его метка.</span>
          <span aria-hidden="true">{comment.length}/{COMMENT_MAX}</span>
        </span>
      </label>

      <Button type="submit" size="lg" fullWidth className="mt-7">
        <Heart className="size-5" aria-hidden /> {amount ? `Поблагодарить на ${rub(amount)}` : "Поблагодарить"}
      </Button>
      {amount && <p className="mt-2 text-center text-xs text-ink-faint">ЮMoney удерживает комиссию с получателя: до автора дойдёт около {rub(amountReceived(amount, method))}.</p>}

      <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-ink-soft">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        <span>Дальше вы окажетесь на защищённой странице yoomoney.ru и заплатите там. Данные карты вводятся только на сайте ЮMoney, до нас они не доходят и нигде не сохраняются.</span>
      </p>
    </form>
  );
}
