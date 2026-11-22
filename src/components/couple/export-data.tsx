"use client";

import { useCallback, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useLoad } from "@/hooks/use-load";
import { GENERIC_ERROR } from "@/lib/errors";
import { buildExport, estimateMediaBytes, type ExportProgress } from "@/services/export";
import { formatBytes } from "@/utils/format-bytes";

const BIG = 300 * 1024 * 1024; // больше этого на телефоне архив может не собраться

/** «Скачать мои данные»: ZIP с таблицами (Excel) и, по желанию, с фото и видео. */
export function ExportData() {
  const { profile, partner, couple } = useWorkspace();
  const [withMedia, setWithMedia] = useState(true);
  const [media, setMedia] = useState<{ bytes: number; count: number } | null>(null);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const controller = useRef<AbortController | null>(null);

  const loadEstimate = useCallback(async () => {
    if (!couple) return;
    try { setMedia(await estimateMediaBytes(couple.id)); } catch { /* подсказка необязательна */ }
  }, [couple]);
  useLoad(loadEstimate);

  if (!profile || !couple) return null;
  const running = progress !== null;
  const big = withMedia && media !== null && media.bytes > BIG;

  async function start() {
    if (!profile || !couple) return;
    setError(""); setInfo("");
    const abort = new AbortController();
    controller.current = abort;
    setProgress({ phase: "data", done: 0, total: 1 });
    try {
      const { blob, skipped } = await buildExport({
        coupleId: couple.id,
        me: { id: profile.id, name: profile.display_name },
        partner: partner ? { id: partner.id, name: partner.real_name ?? partner.display_name } : null,
        coupleStart: couple.start_date,
        withMedia, signal: abort.signal, onProgress: setProgress,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Together-мои-данные-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setInfo(`Готово: ${formatBytes(blob.size)}.${skipped ? ` Не удалось скачать файлов: ${skipped} (список внутри архива).` : ""}`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : GENERIC_ERROR);
    } finally {
      controller.current = null;
      setProgress(null);
    }
  }

  const percent = progress && progress.phase === "media" && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null;
  const phaseText = !progress ? "" : progress.phase === "data" ? "Собираем записи…" : progress.phase === "media" ? `Скачиваем фото и видео: ${progress.done} из ${progress.total}` : "Упаковываем архив…";

  return (
    <div className="rounded-2xl bg-milk p-4">
      <p className="font-semibold">Скачать мои данные</p>
      <p className="mt-1 text-sm text-ink-soft">Архив ZIP: таблицы для Excel (привычки, настроение, дела, календарь, разговоры, желания, благодарности, альбом) и файл «Прочти меня». В архив попадает всё, что вы видите в приложении, в том числе записи партнёра.</p>

      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={withMedia} onChange={(e) => setWithMedia(e.target.checked)} disabled={running} />
        <span>
          Добавить фото и видео
          {media && media.count > 0 && <span className="text-ink-soft"> (в альбоме {media.count}, около {formatBytes(media.bytes)})</span>}
        </span>
      </label>
      {big && <Alert tone="info" className="mt-3">Архив получится большим. На телефоне он может не собраться: скачайте без фото или с компьютера.</Alert>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {running ? (
          <Button variant="secondary" size="sm" onClick={() => controller.current?.abort()}><X className="size-4" aria-hidden /> Отменить</Button>
        ) : (
          <Button size="sm" onClick={() => void start()}><Download className="size-4" aria-hidden /> Скачать ZIP</Button>
        )}
        {running && <span className="text-sm text-ink-soft" role="status">{phaseText}</span>}
      </div>
      {percent !== null && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-accent-600 transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      )}
      {error && <Alert tone="error" className="mt-3">{error}</Alert>}
      {info && <Alert tone="success" className="mt-3">{info}</Alert>}
    </div>
  );
}
