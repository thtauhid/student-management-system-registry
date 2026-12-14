"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { classify } from "@/lib/classify";
import { cn } from "@/lib/utils";

export interface SubmissionVersionInfo {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  submittedAtIso: string;
  isLate: boolean;
}

export interface SubmissionInfo {
  id: string;
  versions: SubmissionVersionInfo[];
  grade: { score: number } | null; // published grades only (enforced server-side)
}

interface Props {
  assessment: { id: string; deadlineIso: string; deadlinePassed: boolean };
  submission: SubmissionInfo | null;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return (
    new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(date) +
    ", " +
    date.getFullYear()
  );
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  const isPdf = mimeType.includes("pdf");
  return (
    <span
      className={cn(
        "grid h-10 w-10 flex-none place-items-center rounded-lg text-[0.65rem] font-extrabold",
        isPdf ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-700",
      )}
      aria-hidden
    >
      {isPdf ? "PDF" : "DOC"}
    </span>
  );
}

export function SubmissionWorkCard({ assessment, submission }: Props) {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const latest = submission?.versions[0] ?? null;
  const grade = submission?.grade ?? null;

  async function submitWork() {
    if (!selectedFile) return;
    setError(null);
    setBusy(true);
    const form = new FormData();
    form.set("assessmentId", assessment.id);
    form.set("file", selectedFile);
    const response = await fetch("/api/submissions", { method: "POST", body: form }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Upload failed. Please try again.");
      return;
    }
    setSelectedFile(null);
    setInputKey((k) => k + 1);
    router.refresh();
  }

  async function unsubmit() {
    if (!submission) return;
    setError(null);
    setBusy(true);
    const response = await fetch(`/api/submissions/${submission.id}/unsubmit`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not unsubmit.");
      return;
    }
    router.refresh();
  }

  const attachZone = (label: string) => (
    <>
      <label
        htmlFor={submission ? "replace-file" : "submission-file"}
        className="relative mt-3 flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center font-semibold text-slate-800 hover:border-primary hover:text-primary focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/50"
      >
        <Plus className="h-5 w-5" aria-hidden />
        {label}
        <span className="text-xs font-normal text-muted-foreground">PDF or DOCX · up to 10 MB</span>
        <input
          key={inputKey}
          id={submission ? "replace-file" : "submission-file"}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {selectedFile && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border bg-background px-3 py-2" role="status">
          <FileTypeIcon mimeType={selectedFile.type} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{selectedFile.name}</span>
            <span className="block text-xs text-muted-foreground">{formatSize(selectedFile.size)} · ready to turn in</span>
          </span>
          <button
            type="button"
            className="text-sm text-muted-foreground hover:text-foreground"
            aria-label="Remove selected file"
            onClick={() => {
              setSelectedFile(null);
              setInputKey((k) => k + 1);
            }}
          >
            &times;
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {!submission || !latest ? (
        <>
          <p className="text-sm text-muted-foreground">
            Status: <span className="font-medium text-foreground">Not turned in</span>
            {assessment.deadlinePassed && " · the deadline has passed, so this will be recorded as a late submission"}
          </p>
          {attachZone("Add attachment")}
          <Button type="button" className="w-full" disabled={!selectedFile || busy} onClick={submitWork}>
            {busy ? "Turning in…" : "Turn in"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Add a file to enable Turn in</p>
        </>
      ) : (
        <>
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm",
              latest.isLate ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900",
            )}
            role="status"
          >
            {latest.isLate ? (
              <Clock className="mt-0.5 h-5 w-5 flex-none" aria-hidden />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-none" aria-hidden />
            )}
            <span>
              <strong className="block">{latest.isLate ? "Turned in late" : "Turned in"}</strong>
              {formatDateTime(latest.submittedAtIso)}
              {latest.isLate ? " — after the deadline" : " · on time"}
            </span>
          </div>

          <div className="flex items-center gap-3 rounded-lg border bg-slate-50/60 px-3 py-2.5">
            <FileTypeIcon mimeType={latest.mimeType} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{latest.fileName}</span>
              <span className="block text-xs text-muted-foreground">
                {formatSize(latest.fileSize)} · Version {submission.versions.length}
              </span>
            </span>
            <Button variant="ghost" size="sm" asChild>
              <a href={`/api/submissions/${submission.id}/file`} target="_blank" rel="noreferrer">
                View
              </a>
            </Button>
          </div>

          {grade ? (
            <div className="flex items-center gap-4 rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3">
              <span className="text-2xl font-extrabold tracking-tight">
                {grade.score}
                <span className="text-sm font-medium text-muted-foreground">/100</span>
              </span>
              <span>
                <Badge variant="outline" className="border-emerald-300 bg-emerald-100 font-semibold text-emerald-800">
                  {classify(grade.score)}
                </Badge>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Returned grade · also on <Link href="/my/marksheet" className="text-primary hover:underline">your marksheet</Link>
                </span>
              </span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Your grade has not been published yet. It will appear here and on your marksheet once staff publish it.
            </p>
          )}

          {!grade && (
            <>
              {attachZone("Replace attachment")}
              <Button type="button" variant="outline" className="w-full" disabled={!selectedFile || busy} onClick={submitWork}>
                {busy ? "Uploading…" : "Upload replacement"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={unsubmit}>
                Unsubmit
              </Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
