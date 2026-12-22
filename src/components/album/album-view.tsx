"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Loader2, Play } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AlbumLightbox } from "@/components/album/album-lightbox";
import { AlbumUploadDialog } from "@/components/album/album-upload-dialog";
import { useAlbum, useAlbumUpload } from "@/components/album/use-album";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { featureOn } from "@/utils/features";
import { cn } from "@/utils/cn";
import { isVideo } from "@/lib/video";
import type { AlbumPhoto } from "@/types";

import { tr, currentLocale } from "@/lib/i18n/tr";
import { LoadingState } from "@/components/ui/spinner";
/** В отдельном разделе у фото свой заголовок страницы, а во вкладке «Альбома» остаются только подпись и кнопка добавления. */
function AlbumHeader({ embedded, description, actions }: { embedded: boolean; description: string; actions: React.ReactNode }) {
  if (!embedded) return <PageHeader title={tr("dashboard-view.25")} description={description} actions={actions} />;
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-soft">{description}</p>
      {actions}
    </div>
  );
}
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

const monthLabel = (key: string) => {
  const text = new Intl.DateTimeFormat(currentLocale(), { month: "long", year: "numeric" }).format(new Date(`${key}-15T12:00:00`));
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export function AlbumView({ embedded = false }: { embedded?: boolean } = {}) {
  const { couple, profile, partner } = useWorkspace();
  const { photos, thumbs, error, reload } = useAlbum();
  const { run, progress, error: uploadError } = useAlbumUpload(() => void reload());
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  /** Выбранные фото ждут, пока вы укажете даты. */
  const [pending, setPending] = useState<File[] | null>(null);

  if (!couple || !profile) return null;
  if (!featureOn(couple, "album")) {
    return (
      <div className="mx-auto max-w-md rounded-card bg-paper p-8 text-center shadow-soft ring-1 ring-sand-200">
        <p className="font-semibold">{tr("album-view.1")}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{tr("album-view.2")}</p>
        <Link href="/settings#features" className="mt-4 inline-block text-sm font-semibold text-accent-700 underline underline-offset-4">{tr("invite-view.18")}</Link>
      </div>
    );
  }

  const nameOf = (id: string) => (id === profile.id ? tr("hero-photo-settings.6") : partner?.display_name ?? tr("hero-photo-settings.7"));
  const list = photos ?? [];
  const groups: { key: string; items: { photo: AlbumPhoto; index: number }[] }[] = [];
  list.forEach((photo, index) => {
    const key = photo.taken_on.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push({ photo, index });
    else groups.push({ key, items: [{ photo, index }] });
  });
  const uploading = progress !== null;
  const pick = (files: FileList | null) => {
    const images = files ? Array.from(files).filter((f) => f.type.startsWith("image/") || isVideo(f)) : [];
    if (images.length) setPending(images);
    if (input.current) input.current.value = "";
  };

  return (
    <div
      className="mx-auto max-w-6xl"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files); }}
    >
      <AlbumHeader embedded={embedded}
        description={list.length > 0 ? tr("album-view.3", { length: list.length }) : tr("album-view.4")}
        actions={
          <>
            <input ref={input} type="file" accept="image/*,video/*" multiple className="sr-only" tabIndex={-1} aria-label={tr("album-preview.3")} onChange={(e) => pick(e.target.files)} />
            <Button onClick={() => input.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
              {uploading ? `${progress.stage ?? tr("album-view.6")}${progress.fraction !== undefined ? ` ${Math.round(progress.fraction * 100)}%` : ""} (${Math.min(progress.done + 1, progress.total)} ${tr("album-view.5")} ${progress.total})` : tr("export-data.9")}
            </Button>
          </>
        }
      />

      {uploadError && <Alert tone="error" className="mb-4">{uploadError}</Alert>}
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <div className={cn("rounded-card transition", dragging && "bg-accent-50 ring-2 ring-dashed ring-accent-600")}>
        {photos === null ? (
          <LoadingState />
        ) : list.length === 0 ? (
          <div className="rounded-card border border-dashed border-sand-300 bg-paper px-5 py-12">
            <EmptyState
              icon={ImagePlus}
              title={tr("album-view.7")}
              description={tr("album-view.8")}
              action={<Button onClick={() => input.current?.click()} disabled={uploading}><ImagePlus className="size-4" aria-hidden /> {tr("avatar-picker.3")}</Button>}
            />
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="mb-8" aria-label={monthLabel(group.key)}>
              <h2 className="mb-3 font-serif text-xl font-semibold">{monthLabel(group.key)}</h2>
              <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 md:grid-cols-5 lg:grid-cols-6">
                {group.items.map(({ photo, index }) => (
                  <li key={photo.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(index)}
                      aria-label={photo.caption ? tr("album-preview.6", { caption: photo.caption }) : photo.kind === "video" ? tr("album-preview.7") : tr("album-preview.8")}
                      className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-sand-100 ring-1 ring-sand-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-600"
                    >
                      {thumbs[photo.thumb_path] && photo.thumb_path !== photo.media_path && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={thumbs[photo.thumb_path]} alt={photo.caption ?? ""} loading="lazy" className="size-full object-cover transition duration-200 group-hover:scale-[1.04]" />
                      )}
                      {photo.kind === "video" && (
                        <span className="pointer-events-none absolute inset-0 grid place-items-center">
                          <span className="grid size-9 place-items-center rounded-full bg-black/55 text-white"><Play className="size-4 translate-x-px" fill="currentColor" aria-hidden /></span>
                          {photo.duration_sec ? <span className="absolute bottom-1 right-1.5 rounded bg-black/60 px-1 text-[10px] font-semibold tabular-nums text-white">{clock(photo.duration_sec)}</span> : null}
                        </span>
                      )}
                      {photo.caption && <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] font-medium text-white">{photo.caption}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <AlbumUploadDialog files={pending} onClose={() => setPending(null)} onConfirm={(items) => { setPending(null); void run(items); }} />

      {open !== null && list.length > 0 && (
        <AlbumLightbox photos={list} thumbs={thumbs} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} onChanged={() => void reload()} nameOf={nameOf} />
      )}
    </div>
  );
}
