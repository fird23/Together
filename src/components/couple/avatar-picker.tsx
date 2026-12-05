"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AVATAR_ACCEPT, AvatarError, prepareAvatar } from "@/lib/avatar";
import { genericError } from "@/lib/errors";
import { removeAvatar, setAvatar } from "@/services/profile";

import { tr } from "@/lib/i18n/tr";
/** Смена и удаление фото профиля: выбор файла, предпросмотр, сохранение. */
export function AvatarPicker({ userId, path }: { userId: string; path: string | null }) {
  const { refresh } = useWorkspace();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  // Подготовленное фото и адрес для предпросмотра хранятся вместе: так адрес всегда освобождается.
  const [draft, setDraft] = useState<{ blob: Blob; url: string } | null>(null);
  const draftRef = useRef<{ blob: Blob; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);

  // При уходе со страницы освобождаем память, которую занимает предпросмотр.
  useEffect(() => () => {
    if (draftRef.current) URL.revokeObjectURL(draftRef.current.url);
  }, []);

  function replaceDraft(next: { blob: Blob; url: string } | null) {
    if (draftRef.current) URL.revokeObjectURL(draftRef.current.url);
    draftRef.current = next;
    setDraft(next);
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // чтобы можно было выбрать тот же файл ещё раз
    if (!file) return;
    setError(null);
    setPreparing(true);
    try {
      const blob = await prepareAvatar(file);
      replaceDraft({ blob, url: URL.createObjectURL(blob) });
      setSaveError(null);
    } catch (e) {
      setError(e instanceof AvatarError ? e.message : genericError());
    } finally {
      setPreparing(false);
    }
  }

  function closePreview() {
    if (saving) return;
    replaceDraft(null);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setSaveError(null);
    try {
      await setAvatar(userId, draft.blob, path);
      await refresh();
      replaceDraft(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : genericError());
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept={AVATAR_ACCEPT} onChange={onFile} className="sr-only" tabIndex={-1} aria-label={tr("avatar-picker.1")} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} loading={preparing}>
          <Camera className="size-4" aria-hidden /> {path ? tr("avatar-picker.2") : tr("avatar-picker.3")}
        </Button>
        {path && (
          <Button variant="ghost" size="sm" onClick={() => setRemoveOpen(true)}>
            <Trash2 className="size-4" aria-hidden /> {tr("avatar-picker.4")}
          </Button>
        )}
      </div>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      <Modal open={Boolean(draft)} onClose={closePreview} title={tr("avatar-picker.5")} description={tr("avatar-picker.6")}>
        <div className="flex justify-center">
          {draft && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.url} alt={tr("avatar-picker.7")} className="size-44 rounded-full object-cover ring-4 ring-accent-100" />
          )}
        </div>
        {saveError && (
          <Alert tone="error" className="mt-4">
            {saveError}
          </Alert>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={closePreview} disabled={saving}>
            {tr("avatar-picker.8")}
          </Button>
          <Button onClick={save} loading={saving}>
            {tr("avatar-picker.9")}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={async () => {
          await removeAvatar(userId, path);
          await refresh();
        }}
        title={tr("avatar-picker.10")}
        description={tr("avatar-picker.11")}
        confirmLabel={tr("avatar-picker.12")}
      />
    </div>
  );
}
