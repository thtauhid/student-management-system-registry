"use client";

import { useActionDialogClose } from "@/components/action-dialog";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProgrammeForm() {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const formEl = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const duration = form.get("durationYears")?.toString();
    const response = await fetch("/api/programmes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.get("code"),
        name: form.get("name"),
        defaultFee: form.get("defaultFee"),
        durationYears: duration ? Number(duration) : undefined,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not create programme.");
      return;
    }
    formEl.reset();
    closeDialog();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="prog-code">Code</Label>
        <Input id="prog-code" name="code" required placeholder="BSC-CS" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="prog-name">Programme name</Label>
        <Input id="prog-name" name="name" required placeholder="BSc Computer Science" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="prog-fee">Default annual fee (£)</Label>
        <Input id="prog-fee" name="defaultFee" required inputMode="decimal" placeholder="9250.00" />
        <p className="text-xs text-muted-foreground">Used as the default when assigning a fee to a student on this programme.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="prog-duration">Duration (years, optional)</Label>
        <Input id="prog-duration" name="durationYears" type="number" min={1} max={10} />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Adding…" : "Add programme"}
      </Button>
    </form>
  );
}

export interface EditableProgramme {
  id: string;
  code: string;
  name: string;
  defaultFee: string;
  durationYears: number | null;
}

/** Correct programme catalogue details (code, name, default fee, duration). */
export function EditProgrammeForm({ programme }: { programme: EditableProgramme }) {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const duration = form.get("durationYears")?.toString();
    const response = await fetch(`/api/programmes/${programme.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.get("code"),
        name: form.get("name"),
        defaultFee: form.get("defaultFee"),
        durationYears: duration ? Number(duration) : null,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not save changes.");
      return;
    }
    closeDialog();
    router.refresh();
  }

  return (
    /* key remounts the uncontrolled inputs after a save + refresh, so the
       defaultValues cannot go stale (same pattern as the deadline form). */
    <form
      key={`${programme.code}|${programme.name}|${programme.defaultFee}|${programme.durationYears ?? ""}`}
      onSubmit={onSubmit}
      className="grid gap-4 sm:grid-cols-2"
    >
      {error && <p role="alert" className="text-sm font-medium text-destructive sm:col-span-2">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="edit-prog-code">Code</Label>
        <Input id="edit-prog-code" name="code" required defaultValue={programme.code} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-prog-name">Programme name</Label>
        <Input id="edit-prog-name" name="name" required defaultValue={programme.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-prog-fee">Default annual fee (£)</Label>
        <Input id="edit-prog-fee" name="defaultFee" required inputMode="decimal" defaultValue={programme.defaultFee} aria-describedby="edit-prog-fee-help" />
        <p id="edit-prog-fee-help" className="text-xs text-muted-foreground">
          Only affects fees assigned afterwards — existing charges are untouched.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-prog-duration">Duration (years, optional)</Label>
        <Input id="edit-prog-duration" name="durationYears" type="number" min={1} max={10} defaultValue={programme.durationYears ?? ""} />
      </div>
      <Button type="submit" variant="outline" className="w-full sm:col-span-2" disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
