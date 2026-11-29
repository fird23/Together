"use client";

import { useMemo, useState } from "react";
import { Bell, CalendarDays, Gift, Images, LayoutGrid, Palette, PiggyBank, Smartphone, Smile, Target, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Illustration } from "@/components/ui/illustrations";
import { useWorkspace } from "@/components/providers/workspace-provider";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Smile, title: "Настроение", text: "Отмечайте, как вы сегодня, и подписывайте это парой слов." },
  { icon: Target, title: "Привычки", text: "Общие и личные, с сериями и прогрессом за день." },
  { icon: CalendarDays, title: "Календарь", text: "Месяц и неделя с событиями по часам. Видно, кто что запланировал." },
  { icon: PiggyBank, title: "Копилка", text: "Общие и личные цели, взносы и прогресс." },
  { icon: Gift, title: "Вишлисты", text: "Ваши желания и личные отметки на желаниях партнёра, их он не увидит." },
  { icon: Images, title: "Альбом и разговоры", text: "Общие фото и видео, а ещё спокойные разговоры, когда нужно что-то обсудить." },
];

const tips: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: LayoutGrid, title: "Главная под себя", text: "Кнопка «Настроить блоки» на главной: переставляйте, сворачивайте и скрывайте блоки." },
  { icon: CalendarDays, title: "Календарь на телефоне", text: "Подержите событие в неделе, и оно «поднимется»: перенесите его на другой день или время." },
  { icon: Palette, title: "Темы и украшения", text: "Девять тем и украшения к ним в настройках, в разделе «Оформление»." },
  { icon: Bell, title: "Профиль и уведомления", text: "Аватарка справа вверху открывает профиль, настройки и поддержку, а колокольчик показывает напоминания." },
  { icon: Smartphone, title: "Как приложение", text: "Добавьте сайт на экран «Домой» или скачайте приложение для Android: в нём есть виджеты." },
];

const STEPS = ["Добро пожаловать в Together", "Что здесь есть", "Полезно знать"] as const;

/** Ключ в localStorage: пройдено ли приветствие на этом устройстве. Нужен и разделу «О приложении», чтобы показать его снова. */
export const tourKeyFor = (profileId: string) => `together-tour-v1-${profileId}`;

/** Короткое приветствие при первом входе. Показывается один раз на устройство. */
export function WelcomeTour() {
  const { profile } = useWorkspace();
  const [closed, setClosed] = useState(false);
  const [step, setStep] = useState(0);
  const key = profile ? tourKeyFor(profile.id) : null;
  // Показываем, пока на этом устройстве тур ещё не пройден
  const unseen = useMemo(() => {
    if (!key) return false;
    try { return !window.localStorage.getItem(key); } catch { return false; /* без хранилища просто не показываем */ }
  }, [key]);
  const open = unseen && !closed;

  function finish() {
    if (key) try { window.localStorage.setItem(key, "1"); } catch { /* ignore */ }
    setClosed(true);
  }

  return (
    <Modal open={open} onClose={finish} title={STEPS[step]}>
      <div className="tour-body">
        {step === 0 && (
          <div className="flex flex-col items-center text-center">
            <Illustration kind="welcome" className="h-28 w-36" />
            <p className="mt-3 leading-relaxed text-ink-soft">Это ваше общее пространство для двоих: считайте дни вместе, планируйте, поддерживайте друг друга маленькими шагами. Покажем главное за полминуты.</p>
          </div>
        )}
        {step === 1 && (
          <ul className="space-y-3">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-100 text-accent-700"><Icon className="size-5" aria-hidden /></span>
                <div><p className="font-semibold">{title}</p><p className="text-sm leading-relaxed text-ink-soft">{text}</p></div>
              </li>
            ))}
          </ul>
        )}
        {step === 2 && (
          <ul className="space-y-3">
            {tips.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-100 text-accent-700"><Icon className="size-5" aria-hidden /></span>
                <div><p className="font-semibold">{title}</p><p className="text-sm leading-relaxed text-ink-soft">{text}</p></div>
              </li>
            ))}
          </ul>
        )}

        <div className="tour-dots" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
        <div className="mt-6 flex items-center justify-between gap-3">
          {step === 0 ? <Button variant="ghost" onClick={finish}>Пропустить</Button> : <Button variant="ghost" onClick={() => setStep(step - 1)}>Назад</Button>}
          {step < STEPS.length - 1 ? <Button onClick={() => setStep(step + 1)}>Далее</Button> : <Button onClick={finish}>Начать</Button>}
        </div>
      </div>
    </Modal>
  );
}
