"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Heart, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ReleaseNotes } from "@/components/couple/release-notes";
import { QrCode } from "@/components/ui/qr-code";
import { AndroidAppCard } from "@/components/native/android-app-card";
import { tourKeyFor } from "@/components/couple/welcome-tour";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_VERSION, RELEASES } from "@/lib/changelog";
import { BUILD_ID, buildLabel, platformName } from "@/lib/app-info";
import { formatDateRu } from "@/utils/days";
import { thanksEnabled } from "@/lib/thanks";

const PLATFORMS: Record<string, string> = {
  "android-app": "приложение для Android", "android-pwa": "Android, установленный сайт", "android-web": "Android, браузер",
  "ios-pwa": "iPhone, установленный сайт", "ios-web": "iPhone, браузер", desktop: "компьютер",
};

/** Раздел «О приложении»: версия, история изменений, повторный показ подсказок. */
export function AboutApp() {
  const { profile } = useWorkspace();
  const router = useRouter();
  const [history, setHistory] = useState(false);
  const [build, setBuild] = useState(BUILD_ID);
  const [platform, setPlatform] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void buildLabel().then((label) => { setBuild(label); setPlatform(PLATFORMS[platformName()] ?? ""); setOrigin(window.location.origin); });
  }, []);

  async function copySite() {
    try { await navigator.clipboard.writeText(origin); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* ссылка видна рядом, можно выделить */ }
  }
  async function shareSite() {
    try { await navigator.share({ title: "Together", text: "Together: приватное пространство для двоих", url: origin }); } catch { /* закрыли окно или нет поддержки */ }
  }

  function replayTour() {
    if (profile) try { window.localStorage.removeItem(tourKeyFor(profile.id)); } catch { /* ignore */ }
    router.push("/dashboard");
  }

  return (
    <div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-ink-soft">Версия</dt>
        <dd className="font-semibold">{APP_VERSION} <span className="font-normal text-ink-faint">от {formatDateRu(RELEASES[0].date)}</span></dd>
        <dt className="text-ink-soft">Сборка</dt>
        <dd className="break-all">{build}</dd>
        {platform && <><dt className="text-ink-soft">Где открыто</dt><dd>{platform}</dd></>}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button variant="secondary" size="sm" onClick={() => setHistory(true)}>Что нового</Button>
        <Button variant="secondary" size="sm" onClick={replayTour}>Показать подсказки заново</Button>
        <Link href="/support" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">Сообщить о проблеме</Link>
        <Link href="/privacy" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">Политика конфиденциальности</Link>
        <Link href="/terms" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">Соглашение</Link>
      </div>
      <AndroidAppCard />
      {thanksEnabled && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Поблагодарить автора</p>
            <p className="mt-1 text-sm text-ink-soft">Together бесплатный и без рекламы. Если он вам нравится, можно сказать спасибо любой суммой. Это добровольно.</p>
          </div>
          <Link href="/thanks" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-control bg-accent-600 px-4 text-sm font-semibold text-on-accent hover:bg-accent-700"><Heart className="size-4" aria-hidden /> Поблагодарить</Link>
        </div>
      )}
      {origin && (
        <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center">
          <QrCode value={origin} size={132} label="QR-код сайта Together" />
          <div className="text-center sm:text-left">
            <p className="font-semibold">Поделиться Together</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Покажите этот код другу или отправьте ссылку: он откроет сайт, зарегистрируется и сможет создать свою пару или принять приглашение.</p>
            <p className="mt-2 break-all text-xs text-ink-faint">{origin}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Button variant="secondary" size="sm" onClick={() => void copySite()}>{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} {copied ? "Скопировано" : "Копировать ссылку"}</Button>
              {typeof navigator !== "undefined" && "share" in navigator && <Button variant="secondary" size="sm" onClick={() => void shareSite()}><Share2 className="size-4" aria-hidden /> Отправить</Button>}
            </div>
          </div>
        </div>
      )}
      <Modal open={history} onClose={() => setHistory(false)} title="История изменений" size="lg">
        <ReleaseNotes releases={RELEASES} />
        <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 flex justify-end border-t border-sand-200 bg-paper px-6 py-4 sm:-mx-7 sm:-mb-7 sm:px-7"><Button onClick={() => setHistory(false)}>Закрыть</Button></div>
      </Modal>
    </div>
  );
}
