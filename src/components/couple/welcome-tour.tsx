"use client";

import { useMemo, useState } from "react";
import { Bell, CalendarDays, Gift, Images, LayoutGrid, Palette, PiggyBank, Smartphone, Smile, Target, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Illustration } from "@/components/ui/illustrations";
import { useWorkspace } from "@/components/providers/workspace-provider";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const features: { icon: LucideIcon; title: string; text: string }[] = lazyI18n(() => ([
  { icon: Smile, title: tr("dashboard-view.8"), text: tr("welcome-tour.1") },
  { icon: Target, title: tr("feature-settings.1"), text: tr("welcome-tour.2") },
  { icon: CalendarDays, title: tr("calendar-preview.1"), text: tr("welcome-tour.3") },
  { icon: PiggyBank, title: tr("dashboard-view.31"), text: tr("welcome-tour.4") },
  { icon: Gift, title: tr("dashboard-view.13"), text: tr("welcome-tour.5") },
  { icon: Images, title: tr("welcome-tour.6"), text: tr("welcome-tour.7") },
]));

const tips: { icon: LucideIcon; title: string; text: string }[] = lazyI18n(() => ([
  { icon: LayoutGrid, title: tr("welcome-tour.8"), text: tr("welcome-tour.9") },
  { icon: CalendarDays, title: tr("welcome-tour.10"), text: tr("welcome-tour.11") },
  { icon: Palette, title: tr("welcome-tour.12"), text: tr("welcome-tour.13") },
  { icon: Bell, title: tr("welcome-tour.14"), text: tr("welcome-tour.15") },
  { icon: Smartphone, title: tr("welcome-tour.16"), text: tr("welcome-tour.17") },
]));

const STEPS = lazyI18n(() => ([tr("welcome-tour.18"), tr("welcome-tour.19"), tr("welcome-tour.20")] as const));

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
            <p className="mt-3 leading-relaxed text-ink-soft">{tr("welcome-tour.21")}</p>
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
          {step === 0 ? <Button variant="ghost" onClick={finish}>{tr("welcome-tour.22")}</Button> : <Button variant="ghost" onClick={() => setStep(step - 1)}>{tr("create-couple-view.6")}</Button>}
          {step < STEPS.length - 1 ? <Button onClick={() => setStep(step + 1)}>{tr("welcome-tour.23")}</Button> : <Button onClick={finish}>{tr("welcome-tour.24")}</Button>}
        </div>
      </div>
    </Modal>
  );
}
