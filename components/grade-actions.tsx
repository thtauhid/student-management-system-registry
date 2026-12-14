"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { classify } from "@/lib/classify";

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!response) return { ok: false, error: "Could not reach the server." };
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) return { ok: false, error: typeof data.error === "string" ? data.error : "Request failed." };
  return { ok: true, data };
}

export function GradeSaveForm({
  assessmentId,
  studentId,
  studentName,
  initialScore,
  showClassificationPreview = true,
}: {
  assessmentId: string;
  studentId: string;
  studentName: string;
  initialScore: number | null;
  /** Set false where a Classification column already shows it (Results page). */
  showClassificationPreview?: boolean;
}) {
  const router = useRouter();
  const [score, setScore] = useState(initialScore === null ? "" : String(initialScore));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const numeric = score === "" ? null : Number(score);
  const preview =
    numeric !== null && Number.isInteger(numeric) && numeric >= 0 && numeric <= 100 ? classify(numeric) : null;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const response = await fetch("/api/grades", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assessmentId, studentId, score: Number(score) }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not save grade.");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`grade-${studentId}`}>Grade for {studentName} (0–100)</label>
      <Input
        id={`grade-${studentId}`}
        type="number"
        min={0}
        max={100}
        step={1}
        required
        value={score}
        onChange={(e) => setScore(e.target.value)}
        className="w-24"
        placeholder="0–100"
        aria-invalid={score !== "" && preview === null ? true : undefined}
      />
      {preview && showClassificationPreview && <Badge variant="secondary">{preview}</Badge>}
      <Button type="submit" size="sm" disabled={busy || preview === null}>
        {busy ? "Saving…" : initialScore === null ? "Save grade" : "Update"}
      </Button>
      {error && (
        <span role="alert" className="w-full text-xs font-medium text-destructive">{error}</span>
      )}
    </form>
  );
}

export function PublishToggleButton({
  assessmentId,
  studentId,
  published,
}: {
  assessmentId: string;
  studentId: string;
  published: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setError(null);
    setBusy(true);
    const result = await postJson("/api/grades/publish", { assessmentId, studentId, published: !published });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not update visibility.");
      return;
    }
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        className="text-sm font-semibold text-primary hover:underline disabled:opacity-50"
      >
        {busy ? "Saving…" : published ? "Withhold" : "Publish"}
      </button>
      {error && <span role="alert" className="text-xs font-medium text-destructive">{error}</span>}
    </span>
  );
}

export function BulkPublishButton({ assessmentId, unpublishedCount }: { assessmentId: string; unpublishedCount: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function publishAll() {
    if (!window.confirm(`Publish all ${unpublishedCount} unpublished grade(s) for this assessment? Students will see them immediately. You can withhold individuals afterwards.`)) {
      return;
    }
    setError(null);
    setBusy(true);
    const result = await postJson("/api/grades/publish-bulk", { assessmentId });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Bulk publish failed.");
      return;
    }
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <Button type="button" size="sm" onClick={publishAll} disabled={busy || unpublishedCount === 0}>
        {busy ? "Publishing…" : "Publish all grades"}
      </Button>
      {error && <span role="alert" className="text-xs font-medium text-destructive">{error}</span>}
    </span>
  );
}
