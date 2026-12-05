/**
 * Версии и список изменений: единственный источник для окна «Что нового», раздела «О приложении» и CHANGELOG.md.
 *
 * Нумерация MAJOR.MINOR.PATCH:
 *  • MAJOR (2.0.0): заметно меняется устройство приложения или требуется перенос данных;
 *  • MINOR (1.1.0): новые возможности, всё прежнее работает как раньше;
 *  • PATCH (1.0.1): исправления и мелкие улучшения.
 * Новая версия всегда добавляется В НАЧАЛО списка RELEASES, а то же число пишется в package.json (проверяет тест).
 */
import { currentLang, tr } from "@/lib/i18n/tr";
import type { MessageKey } from "@/lib/i18n/messages";

export type ChangeKind = "new" | "improved" | "fixed";
export type Change = { kind: ChangeKind; text: string };
export type Release = {
  version: string;
  /** Дата выхода, ГГГГ-ММ-ДД. */
  date: string;
  title: string;
  /** Одно-два предложения о главном в этой версии. */
  summary?: string;
  /** Подсказка, которая показывается под списком изменений. */
  tip?: string;
  changes: Change[];
  /** Английский перевод: те же пункты в том же порядке. */
  en?: { title: string; summary?: string; tip?: string; changes: string[] };
};

export const RELEASES: Release[] = [
  {
    version: "0.9.0",
    date: "2026-11-29",
    title: "Предрелизная версия",
    summary: "Всё основное уже работает. В этой версии виджеты, QR-код, обновление приложения с сайта и юридические страницы: после них выйдет релиз 1.0.",
    tip: "Приложение для Android, его виджеты и QR-код для друзей находятся в «Настройки → Приложение».",
    en: {
      title: "Pre-release version",
      summary: "All the main things already work. This version brings widgets, a QR code, in-site app updates and the legal pages: release 1.0 follows after them.",
      tip: "The Android app, its widgets and the QR code for friends are in “Settings → App”.",
      changes: [
        "Five separate Android widgets: “Flame”, “To-dos”, “Calendar”, “Mood” and “Weekly summary”. They're small by default and show more when stretched.",
        "A QR code for the couple invitation and for the site itself: show it to a friend so they can open Together.",
        "A new mood picker: a wheel of eight basic emotions. Tap a sector and its shades unfold outside; on a phone you can touch, slide to a shade and release.",
        "Subtasks in to-dos can have a color, and the due date is chosen in our own calendar, which also works on a phone.",
        "Birthdays in the profile: your partner will see it and how many days are left.",
        "Settings are split into sections: appearance, notifications, couple and privacy, account and security, app, about Together.",
        "A deleted profile can be restored within 100 days: just sign in again.",
        "A calendar filter by author: all events, only yours or only your partner's. On a phone it's a single button with a list.",
        "You can download the Android app straight from the site, and when a new version comes out the app offers to update itself.",
        "A Privacy Policy, Terms of Use and a notice about data stored on the device. Consent is required when signing up, and the document links are in “Settings → About Together”.",
        "The week in the calendar on a phone fits on the screen without horizontal scrolling: the weekday on top, the date below.",
        "A “Thank the author” page: a voluntary transfer of any amount via YooMoney. It unlocks nothing and obliges you to nothing.",
      ],
    },
    changes: [
      { kind: "new", text: "Пять отдельных виджетов для Android: «Огонёк», «Дела», «Календарь», «Настроение» и «Итоги недели». Они маленькие по умолчанию, а если растянуть, показывают больше." },
      { kind: "new", text: "QR-код для приглашения в пару и для самого сайта: покажите его другу, чтобы он открыл Together." },
      { kind: "new", text: "Новый выбор настроения: круг из восьми базовых эмоций. Нажмите на сектор, и снаружи раскроются его оттенки; на телефоне можно коснуться, провести к оттенку и отпустить." },
      { kind: "new", text: "В делах у подпунктов можно выбирать цвет, а срок выбирается в собственном календаре, который работает и на телефоне." },
      { kind: "new", text: "В профиле появился день рождения: партнёр увидит его и сколько дней осталось." },
      { kind: "new", text: "Настройки разбиты на разделы: оформление, уведомления, пара и приватность, аккаунт и безопасность, приложение, о Together." },
      { kind: "new", text: "Удалённый профиль можно восстановить в течение 100 дней: достаточно войти снова." },
      { kind: "new", text: "Фильтр календаря по автору: все события, только ваши или только партнёра. На телефоне это одна кнопка со списком." },
      { kind: "new", text: "Скачать приложение для Android можно прямо с сайта, а когда выходит новая версия, приложение само предложит обновиться." },
      { kind: "new", text: "Политика конфиденциальности, пользовательское соглашение и уведомление о хранении данных на устройстве. При регистрации нужно согласие, ссылки на документы лежат в «Настройки → О Together»." },
      { kind: "improved", text: "Неделя в календаре на телефоне помещается на экране без горизонтальной прокрутки: сверху день недели, ниже число." },
      { kind: "new", text: "Страница «Поблагодарить автора»: добровольный перевод любой суммы через ЮMoney. Ничего не открывает и ни к чему не обязывает." },
    ],
  },
];

export const APP_VERSION = RELEASES[0].version;
export const KIND_LABEL: Record<ChangeKind, string> = { new: "Новое", improved: "Улучшено", fixed: "Исправлено" };

/** Подпись типа изменения на языке интерфейса. */
export const kindLabel = (kind: ChangeKind) => tr(`changelog.${kind}` as MessageKey);

/** Версия для показа: на английском берёт перевод, если он есть. */
export function localizeRelease(release: Release): Release {
  const en = release.en;
  if (currentLang() !== "en" || !en) return release;
  return { ...release, title: en.title, summary: en.summary ?? release.summary, tip: en.tip ?? release.tip, changes: release.changes.map((c, i) => ({ ...c, text: en.changes[i] ?? c.text })) };
}

export const isValidVersion = (v: string) => /^\d+\.\d+\.\d+$/.test(v);

/** Сравнение версий: отрицательное, если a старше b; 0, если равны. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** Версии новее той, что человек уже видел (от новых к старым). Если ничего не видел, возвращаем только последнюю. */
export function releasesSince(seen: string | null, limit = 3): Release[] {
  if (!seen || !isValidVersion(seen)) return RELEASES.slice(0, 1);
  return RELEASES.filter((r) => compareVersions(r.version, seen) > 0).slice(0, limit);
}
