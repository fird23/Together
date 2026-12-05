"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ReleaseNotes } from "@/components/couple/release-notes";
import { tourKeyFor } from "@/components/couple/welcome-tour";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_VERSION, RELEASES } from "@/lib/changelog";
import { BUILD_ID, buildLabel, platformName } from "@/lib/app-info";
import { formatDateRu } from "@/utils/days";
import { thanksEnabled } from "@/lib/thanks";

import { tr } from "@/lib/i18n/tr";
import { lazyI18n } from "@/lib/i18n/lazy";
const PLATFORMS: Record<string, string> = lazyI18n(() => ({
  "android-app": tr("about-app.1"), "android-pwa": tr("about-app.2"), "android-web": tr("about-app.3"),
  "ios-pwa": tr("about-app.4"), "ios-web": tr("about-app.5"), desktop: tr("about-app.6"),
}));

/** Раздел «О приложении»: версия, история изменений, повторный показ подсказок. */
export function AboutApp() {
  const { profile } = useWorkspace();
  const router = useRouter();
  const [history, setHistory] = useState(false);
  const [build, setBuild] = useState(BUILD_ID);
  const [platform, setPlatform] = useState("");

  useEffect(() => {
    void buildLabel().then((label) => { setBuild(label); setPlatform(PLATFORMS[platformName()] ?? ""); });
  }, []);

  function replayTour() {
    if (profile) try { window.localStorage.removeItem(tourKeyFor(profile.id)); } catch { /* ignore */ }
    router.push("/dashboard");
  }

  return (
    <div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-ink-soft">{tr("about-app.7")}</dt>
        <dd className="font-semibold">{APP_VERSION} <span className="font-normal text-ink-faint">{tr("about-app.8", { v: formatDateRu(RELEASES[0].date) })}</span></dd>
        <dt className="text-ink-soft">{tr("about-app.9")}</dt>
        <dd className="break-all">{build}</dd>
        {platform && <><dt className="text-ink-soft">{tr("about-app.10")}</dt><dd>{platform}</dd></>}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button variant="secondary" size="sm" onClick={() => setHistory(true)}>{tr("about-app.11")}</Button>
        <Button variant="secondary" size="sm" onClick={replayTour}>{tr("about-app.12")}</Button>
        <Link href="/support" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">{tr("about-app.13")}</Link>
        <Link href="/privacy" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">{tr("about-app.14")}</Link>
        <Link href="/terms" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-accent-700 hover:bg-accent-50">{tr("about-app.15")}</Link>
      </div>
      {thanksEnabled && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-milk p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{tr("about-app.16")}</p>
            <p className="mt-1 text-sm text-ink-soft">{tr("about-app.17")}</p>
          </div>
          <Link href="/thanks" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-control bg-accent-600 px-4 text-sm font-semibold text-on-accent hover:bg-accent-700"><Heart className="size-4" aria-hidden /> {tr("about-app.18")}</Link>
        </div>
      )}
      <Modal open={history} onClose={() => setHistory(false)} title={tr("about-app.19")} size="lg">
        <ReleaseNotes releases={RELEASES} />
        <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 flex justify-end border-t border-sand-200 bg-paper px-6 py-4 sm:-mx-7 sm:-mb-7 sm:px-7"><Button onClick={() => setHistory(false)}>{tr("about-app.20")}</Button></div>
      </Modal>
    </div>
  );
}
