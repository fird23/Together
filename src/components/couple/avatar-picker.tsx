"use client";

import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ImageEditor } from "@/components/ui/image-editor";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AVATAR_ACCEPT, AVATAR_OUTPUT_SIDE, AvatarError, validateAvatarFile } from "@/lib/avatar";
import { genericError } from "@/lib/errors";
import { removeAvatar, setAvatar } from "@/services/profile";

import { tr } from "@/lib/i18n/tr";
const AVATAR_ASPECTS = [{ id: "square", label: "1:1", ratio: 1 }];
const avatarSize = () => ({ w: AVATAR_OUTPUT_SIDE, h: AVATAR_OUTPUT_SIDE });

/** Смена и удаление фото профиля: выбор файла, затем редактор (положение, масштаб, поворот) и сохранение. */
export function AvatarPicker({ userId, path }: { userId: string; path: string | null }) {
  const { refresh } = useWorkspace();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<File | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);

  function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // чтобы можно было выбрать тот же файл ещё раз
    if (!file) return;
    setError(null);
    try {
      validateAvatarFile(file);
      setSource(file);
    } catch (e) {
      setError(e instanceof AvatarError ? e.message : genericError());
    }
  }

  async function save(blob: Blob) {
    await setAvatar(userId, blob, path);
    await refresh();
    setSource(null);
  }

  return (
    <div>
      <input ref={inputRef} type="file" accept={AVATAR_ACCEPT} onChange={onFile} className="sr-only" tabIndex={-1} aria-label={tr("avatar-picker.1")} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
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

      <ImageEditor file={source} title={tr("editor.title.avatar")} shape="circle" aspects={AVATAR_ASPECTS} outputFor={avatarSize} onCancel={() => setSource(null)} onSave={save} />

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
