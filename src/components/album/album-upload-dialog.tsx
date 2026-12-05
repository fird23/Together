"use client";

import { useEffect, useState } from "react";
import { Film, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { readPhotoDate } from "@/lib/exif";
import { MAX_VIDEO_BYTES, canCompressVideo, fmtMB, isVideo } from "@/lib/video";
import type { AlbumUploadItem } from "@/components/album/use-album";
import { PlainImage } from "@/components/ui/plain-image";

import { tr } from "@/lib/i18n/tr";
const localDay = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const todayStr = () => localDay(Date.now());

type Row = { file: File; idx: number; date: string; edited: boolean };

export function AlbumUploadDialog({ files, onClose, onConfirm }: { files: File[] | null; onClose: () => void; onConfirm: (items: AlbumUploadItem[]) => void }) {
  return (
    <Modal open={files !== null} onClose={onClose} title={tr("album-upload-dialog.1")} description={tr("album-upload-dialog.2")}>
      {files && <UploadForm key={files.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join("|")} files={files} onClose={onClose} onConfirm={onConfirm} />}
    </Modal>
  );
}

function UploadForm({ files, onClose, onConfirm }: { files: File[]; onClose: () => void; onConfirm: (items: AlbumUploadItem[]) => void }) {
  const [rows, setRows] = useState<Row[]>(() => files.map((file, idx) => ({ file, idx, date: file.lastModified ? localDay(file.lastModified) : todayStr(), edited: false })));
  const [previews, setPreviews] = useState<string[]>([]);
  const [all, setAll] = useState("");
  const canCompress = canCompressVideo();
  const max = todayStr();

  // Дата съёмки из самого снимка точнее даты файла: подставляем её, если вы ещё не меняли дату вручную.
  useEffect(() => {
    let alive = true;
    void Promise.all(files.map((f) => readPhotoDate(f))).then((dates) => {
      if (!alive) return;
      setRows((prev) => prev.map((r, i) => (dates[i] && !r.edited ? { ...r, date: dates[i]! > max ? max : dates[i]! } : r)));
    });
    return () => { alive = false; };
  }, [files, max]);

  // Адреса превью живут, пока открыт диалог. Создаём их при выборе файлов и освобождаем при смене и закрытии.
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    queueMicrotask(() => setPreviews(urls));
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const setDate = (i: number, date: string) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, date, edited: true } : r)));
  const remove = (i: number) => setRows((prev) => prev.filter((_, k) => k !== i));
  const applyAll = () => { if (all) setRows((prev) => prev.map((r) => ({ ...r, date: all, edited: true }))); };
  // Видео больше лимита нужно сжать; если браузер этого не умеет, такой ролик загрузить нельзя.
  const tooBig = (r: Row) => isVideo(r.file) && r.file.size > MAX_VIDEO_BYTES && !canCompress;
  const valid = rows.length > 0 && rows.every((r) => r.date && r.date <= max && !tooBig(r));

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-sand-100 p-3">
        <label htmlFor="album-all-date" className="mb-1.5 block text-sm font-medium">{tr("album-upload-dialog.3")}</label>
        <div className="flex gap-2">
          <input id="album-all-date" type="date" value={all} max={max} onChange={(e) => setAll(e.target.value)} className="hb-input min-w-0 flex-1" />
          <Button type="button" variant="secondary" size="sm" onClick={applyAll} disabled={!all}>{tr("album-upload-dialog.4")}</Button>
        </div>
        <p className="mt-1.5 text-xs text-ink-faint">{tr("album-upload-dialog.5")}</p>
      </div>

      <ul className="max-h-[42dvh] space-y-2 overflow-y-auto pr-1">
        {rows.map((r, i) => (
          <li key={r.idx} className="flex items-center gap-3 rounded-xl bg-paper p-2 ring-1 ring-sand-200">
            {isVideo(r.file)
              ? <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-sand-200">{previews[r.idx] && <video src={`${previews[r.idx]}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />}<span className="absolute inset-0 grid place-items-center bg-black/25 text-white"><Film className="size-5" aria-hidden /></span></span>
              : <PlainImage src={previews[r.idx]} className="size-14 shrink-0 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-ink-faint">{r.file.name}{isVideo(r.file) ? tr("album-upload-dialog.6", { v: fmtMB(r.file.size) }) : ""}</p>
              {tooBig(r) && <p className="text-xs font-medium text-danger">{tr("album-upload-dialog.7", { v: fmtMB(MAX_VIDEO_BYTES) })}</p>}
              {isVideo(r.file) && r.file.size > MAX_VIDEO_BYTES && canCompress && <p className="text-xs text-ink-soft">{tr("album-upload-dialog.8", { v: fmtMB(MAX_VIDEO_BYTES) })}</p>}
              <input type="date" value={r.date} max={max} onChange={(e) => setDate(i, e.target.value)} aria-label={tr("album-upload-dialog.9", { name: r.file.name })} className="hb-input mt-1 w-full" />
            </div>
            <button type="button" onClick={() => remove(i)} aria-label={tr("album-upload-dialog.10")} className="grid size-9 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-sand-100 hover:text-danger"><X className="size-4" aria-hidden /></button>
          </li>
        ))}
      </ul>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>{tr("avatar-picker.8")}</Button>
        <Button onClick={() => { onConfirm(rows.map((r) => ({ file: r.file, takenOn: r.date }))); }} disabled={!valid}>{tr("album-upload-dialog.11", { length: rows.length })}</Button>
      </div>
    </div>
  );
}
