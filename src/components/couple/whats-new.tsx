"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ReleaseNotes } from "@/components/couple/release-notes";
import { tourKeyFor } from "@/components/couple/welcome-tour";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { APP_VERSION, releasesSince } from "@/lib/changelog";

import { tr } from "@/lib/i18n/tr";
/**
 * Окно «Что нового» после обновления: один раз на устройство для каждой новой версии.
 * Тем, кто только что зарегистрировался, оно не показывается (они видят приветствие, а текущую версию считаем виденной).
 */
export function WhatsNew() {
  const { profile } = useWorkspace();
  const [closed, setClosed] = useState(false);
  const key = profile ? `together-whatsnew-${profile.id}` : null;
  const tourKey = profile ? tourKeyFor(profile.id) : null;

  const state = useMemo(() => {
    if (!key || !tourKey) return { mode: "none" as const, releases: [] };
    try {
      if (!window.localStorage.getItem(tourKey)) return { mode: "newcomer" as const, releases: [] };
      const seen = window.localStorage.getItem(key);
      if (seen === APP_VERSION) return { mode: "none" as const, releases: [] };
      return { mode: "show" as const, releases: releasesSince(seen) };
    } catch { return { mode: "none" as const, releases: [] }; /* без хранилища не показываем */ }
  }, [key, tourKey]);

  // Новичок увидит приветствие, а текущую версию считаем уже знакомой
  useEffect(() => {
    if (state.mode === "newcomer" && key) try { window.localStorage.setItem(key, APP_VERSION); } catch { /* ignore */ }
  }, [state.mode, key]);

  function close() {
    if (key) try { window.localStorage.setItem(key, APP_VERSION); } catch { /* ignore */ }
    setClosed(true);
  }

  return (
    <Modal open={state.mode === "show" && !closed} onClose={close} title={tr("about-app.11")} size="lg">
      <ReleaseNotes releases={state.releases} />
      <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 flex justify-end border-t border-sand-200 bg-paper px-6 py-4 sm:-mx-7 sm:-mb-7 sm:px-7"><Button onClick={close}>{tr("whats-new.1")}</Button></div>
    </Modal>
  );
}
