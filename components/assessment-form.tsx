"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateAssessmentForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        module: form.get("module"),
        deadline: form.get("deadline"),
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not create assessment.");
      return;
    }
    event.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="a-title">Title</Label>
        <Input id="a-title" name="title" required placeholder="e.g. Algorithms Coursework" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-module">Module</Label>
        <Input id="a-module" name="module" required placeholder="e.g. CS101 Algorithms" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-deadline">Submission deadline</Label>
        <Input id="a-deadline" name="deadline" type="datetime-local" required aria-describedby="a-deadline-help" />
        <p id="a-deadline-help" className="text-xs text-muted-foreground">
          Students can still submit after this time — late work is flagged, not blocked.
        </p>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : "Create assessment"}</Button>
    </form>
  );
}

export function EditDeadlineForm({ assessmentId, currentDeadline }: { assessmentId: string; currentDeadline: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // datetime-local value (no timezone suffix) in the browser's local time.
  const localValue = new Date(currentDeadline);
  localValue.setMinutes(localValue.getMinutes() - localValue.getTimezoneOffset());
  const defaultValue = localValue.toISOString().slice(0, 16);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/assessments/${assessmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deadline: form.get("deadline") }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not save deadline.");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="edit-deadline">Submission deadline</Label>
        {/* key remounts the uncontrolled input when the saved deadline
            changes after refresh, so defaultValue cannot go stale. */}
        <Input key={currentDeadline} id="edit-deadline" name="deadline" type="datetime-local" required defaultValue={defaultValue} aria-describedby="edit-deadline-help" />
        <p id="edit-deadline-help" className="text-xs text-muted-foreground">
          Existing late flags are not recalculated — they were set when each file was uploaded.
        </p>
      </div>
      <Button type="submit" variant="outline" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save deadline"}</Button>
    </form>
  );
}
