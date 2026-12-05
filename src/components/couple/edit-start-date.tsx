"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useValidatedForm } from "@/hooks/use-validated-form";
import { createCoupleSchema } from "@/lib/validation";
import { updateStartDate } from "@/services/couple";
import { todayISO } from "@/utils/days";
import type { Couple } from "@/types";

import { tr } from "@/lib/i18n/tr";
export function EditStartDate({ couple }: { couple: Couple }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {tr("calendar-context-menu.10")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={tr("create-couple-view.9")}
        description={tr("edit-start-date.1")}
      >
        <EditForm couple={couple} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

// Форма живёт внутри диалога и сбрасывается при каждом открытии.
function EditForm({ couple, onDone }: { couple: Couple; onDone: () => void }) {
  const { refresh } = useWorkspace();
  const { errors, formError, pending, handleSubmit } = useValidatedForm(createCoupleSchema, async (data) => {
    await updateStartDate(couple.id, data.startDate);
    await refresh();
    onDone();
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <TextField
        name="startDate"
        type="date"
        label={tr("edit-start-date.2")}
        icon={CalendarDays}
        defaultValue={couple.start_date}
        max={todayISO()}
        min="1950-01-01"
        error={errors.startDate}
        disabled={pending}
      />
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onDone} disabled={pending}>
          {tr("avatar-picker.8")}
        </Button>
        <Button type="submit" loading={pending}>
          {tr("calendar-event-modal.26")}
        </Button>
      </div>
    </form>
  );
}
