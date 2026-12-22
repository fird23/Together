"use client";

import { useState } from "react";
import { Check, Eye, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/hooks/use-i18n";
import type { MessageKey } from "@/lib/i18n/messages";
import { usePatterns } from "@/hooks/use-patterns";
import { useDecor } from "@/hooks/use-decor";
import { useTextSize } from "@/hooks/use-text-size";
import { TEXT_SIZES } from "@/lib/text-size-store";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { HeroPhotoSettings } from "@/components/couple/hero-photo-settings";
import { THEMES, type ModePreference, type ResolvedMode, type ThemeId } from "@/lib/themes";
import type { DecorMode } from "@/lib/decor-store";
import { cn } from "@/utils/cn";

const modes: { id: ModePreference; labelKey: MessageKey; icon: LucideIcon }[] = [
  { id: "light", labelKey: "appearance.mode.light", icon: Sun },
  { id: "dark", labelKey: "appearance.mode.dark", icon: Moon },
  { id: "system", labelKey: "appearance.mode.system", icon: Monitor },
];

const decorModes: { id: DecorMode; labelKey: MessageKey; textKey: MessageKey }[] = [
  { id: "top", labelKey: "appearance.decor.top", textKey: "appearance.decor.top.text" },
  { id: "full", labelKey: "appearance.decor.full", textKey: "appearance.decor.full.text" },
  { id: "off", labelKey: "appearance.decor.off", textKey: "appearance.decor.off.text" },
];

type Theme = (typeof THEMES)[number];

/** Мини-копия экрана в цветах темы. Тема подключается атрибутами data-* прямо на этом блоке. */
function ThemeMock({ item, mode }: { item: Theme; mode: ResolvedMode }) {
  const { t } = useI18n();
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{t(mode === "light" ? "appearance.mode.light" : "appearance.mode.dark")}</p>
      <div data-theme={item.id} data-mode={mode} className="theme-mock">
        <div className="theme-mock-top">
          <span className="flex items-center"><i /><i /><b className="ml-2 font-serif">Together</b></span>
          <span className="theme-mock-deco" aria-hidden="true">{item.deco}</span>
        </div>
        <div className="theme-mock-body">
          <div className="theme-mock-card">
            <span aria-hidden="true" className="theme-pattern-preview" />
            <span className="block text-xs">{t("appearance.mock.together")}</span>
            <b className="block font-serif text-2xl">{t("appearance.mock.days")}</b>
          </div>
          <div className="theme-mock-card"><span className="bar" /><span className="bar soft" /></div>
          <div className="flex items-center gap-2"><span className="btn">{t("appearance.mock.button")}</span><span className="chip">{t("appearance.mock.chip")}</span></div>
        </div>
      </div>
    </div>
  );
}

/** Предпросмотр темы в светлом и тёмном виде, прежде чем её применять. */
function ThemePreviewDialog({ item, current, onClose, onApply }: { item: Theme | null; current: ThemeId; onClose: () => void; onApply: (id: ThemeId) => void }) {
  const { t } = useI18n();
  return (
    <Modal open={item !== null} onClose={onClose} title={item ? t("appearance.dialogTitle", { name: t(`theme.${item.id}.name` as MessageKey) }) : t("appearance.dialogTitleEmpty")} description={item ? t(`theme.${item.id}.blurb` as MessageKey) : undefined} size="lg">
      {item && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <ThemeMock item={item} mode="light" />
            <ThemeMock item={item} mode="dark" />
          </div>
          <p className="text-sm text-ink-soft">{t("appearance.dialogNote")}</p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>{t("appearance.close")}</Button>
            {current === item.id
              ? <Button disabled><Check className="size-4" aria-hidden /> {t("appearance.inUse")}</Button>
              : <Button onClick={() => { onApply(item.id); onClose(); }}>{t("appearance.apply")}</Button>}
          </div>
        </div>
      )}
    </Modal>
  );
}

function ThemeCard({ item, selected, resolved, onSelect, onPreview }: { item: Theme; selected: boolean; resolved: ResolvedMode; onSelect: () => void; onPreview: () => void }) {
  const { t } = useI18n();
  const name = t(`theme.${item.id}.name` as MessageKey);
  return (
    <div className="relative">
      <label className="relative block cursor-pointer">
        <input type="radio" name="theme" value={item.id} checked={selected} onChange={onSelect} className="peer sr-only" />
        <span className={cn(
          "block rounded-card p-2 ring-1 ring-sand-200 transition-shadow hover:ring-sand-300",
          "peer-checked:ring-2 peer-checked:ring-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-600",
        )}>
          {/* Превью красится своей темой; isolate держит внутренние слои под лентой разделов настроек */}
          <span data-theme={item.id} data-mode={resolved} className="theme-preview relative block overflow-hidden rounded-control bg-milk p-2.5">
            <span aria-hidden="true" className="theme-pattern-preview" />
            <span className="relative block rounded-lg bg-paper/90 p-2.5 shadow-soft ring-1 ring-sand-200">
              <span className="flex gap-1.5">
                <i className="size-3.5 rounded-full bg-accent-600" />
                <i className="size-3.5 rounded-full bg-accent-300" />
                <i className="size-3.5 rounded-full bg-accent-100" />
              </span>
              <span className="mt-2.5 block h-1.5 w-4/5 rounded-full bg-ink" />
              <span className="mt-1.5 block h-1.5 w-3/5 rounded-full bg-sand-300" />
            </span>
          </span>
          <span className="mt-2 flex items-center justify-between px-1.5 pb-0.5 text-sm font-medium">
            {name}
            {selected && <Check className="size-4 text-accent-700" aria-hidden />}
          </span>
        </span>
      </label>
      <button type="button" onClick={onPreview} aria-label={t("appearance.previewTheme", { name })} title={t("appearance.preview")}
        className="absolute right-3.5 top-3.5 grid size-8 place-items-center rounded-full bg-paper/90 text-ink-soft shadow-soft ring-1 ring-sand-200 transition hover:text-ink">
        <Eye className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Выбор режима, цветовой темы (с предпросмотром) и украшений. Настройки хранятся на этом устройстве. */
export function AppearanceSettings() {
  const { theme, mode, resolved, setTheme, setMode } = useTheme();
  const { on: patterns, setOn: setPatterns } = usePatterns();
  const { mode: decor, setMode: setDecor } = useDecor();
  const { size: textSize, setSize: setTextSize } = useTextSize();
  const [preview, setPreview] = useState<Theme | null>(null);
  const { t } = useI18n();

  const grid = (list: readonly Theme[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {list.map((item) => (
        <ThemeCard key={item.id} item={item} selected={theme === item.id} resolved={resolved} onSelect={() => setTheme(item.id)} onPreview={() => setPreview(item)} />
      ))}
    </div>
  );

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="mb-3 font-medium">{t("appearance.mode")}</legend>
        <div className="grid grid-cols-3 gap-1 rounded-control bg-sand-100 p-1">
          {modes.map(({ id, labelKey, icon: Icon }) => (
            <label key={id} className="relative cursor-pointer">
              <input type="radio" name="mode" value={id} checked={mode === id} onChange={() => setMode(id)} className="peer sr-only" />
              <span className="flex h-11 items-center justify-center gap-2 rounded-[0.65rem] px-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink peer-checked:bg-paper peer-checked:text-ink peer-checked:shadow-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent-600">
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{t(labelKey)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 font-medium">{t("appearance.theme")}</legend>
        <p className="mb-3 text-sm text-ink-soft">{t("appearance.theme.hint")}</p>
        {grid(THEMES.filter((item) => !item.season))}
        <p className="mb-3 mt-6 font-medium">{t("appearance.seasonal")} <span className="font-normal text-ink-soft">{t("appearance.seasonal.note")}</span></p>
        {grid(THEMES.filter((item) => item.season))}
      </fieldset>

      <p className="text-sm text-ink-faint">{t("appearance.remembered")}</p>

      <fieldset className="border-t border-sand-200 pt-6">
        <legend className="mb-1 font-medium">{t("appearance.decor")}</legend>
        <p className="mb-3 text-sm text-ink-soft">{t("appearance.decor.hint")}</p>
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {decorModes.map((option) => (
            <label key={option.id} className="relative cursor-pointer">
              <input type="radio" name="decor" value={option.id} checked={decor === option.id} onChange={() => setDecor(option.id)} className="peer sr-only" />
              <span className="block h-full rounded-control px-1.5 py-2 text-center ring-1 ring-sand-200 sm:p-3 sm:text-left transition-colors hover:ring-sand-300 peer-checked:bg-accent-50 peer-checked:ring-2 peer-checked:ring-accent-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-600">
                <span className="block text-xs font-semibold leading-tight sm:text-sm">{t(option.labelKey)}</span>
                <span className="mt-0.5 hidden text-xs text-ink-soft sm:block">{t(option.textKey)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-4 border-t border-sand-200 pt-6">
        <div className="min-w-0">
          <p className="font-medium">{t("appearance.patterns")}</p>
          <p className="text-sm text-ink-soft">{t("appearance.patterns.text")}</p>
        </div>
        <Switch checked={patterns} onChange={setPatterns} label={t("appearance.patterns.label")} />
      </div>

      <fieldset className="border-t border-sand-200 pt-6">
        <legend className="mb-1 font-medium">{t("appearance.textSize")}</legend>
        <p className="mb-3 text-sm text-ink-soft">{t("appearance.textSize.hint")}</p>
        <div className="grid grid-cols-3 gap-1 rounded-control bg-sand-100 p-1">
          {TEXT_SIZES.map((size) => (
            <label key={size} className="relative cursor-pointer">
              <input type="radio" name="text-size" value={size} checked={textSize === size} onChange={() => setTextSize(size)} className="peer sr-only" />
              <span className="flex h-11 items-center justify-center rounded-[0.65rem] px-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink peer-checked:bg-paper peer-checked:text-ink peer-checked:shadow-soft peer-focus-visible:outline-2 peer-focus-visible:outline-accent-600">
                <span className="truncate">{t(`appearance.textSize.${size}` as MessageKey)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <HeroPhotoSettings />

      <ThemePreviewDialog item={preview} current={theme} onClose={() => setPreview(null)} onApply={setTheme} />
    </div>
  );
}
