"use client";

import { useActionDialogClose } from "@/components/action-dialog";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMoney } from "@/lib/format";

interface ProgrammeOption {
  id: string;
  code: string;
  name: string;
  defaultFee: string;
}

const STATUSES = ["Enrolled", "Deferred", "Withdrawn", "Completed"] as const;

export function StudentForm({ programmes }: { programmes: ProgrammeOption[] }) {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [createLogin, setCreateLogin] = useState(true);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"),
        email: form.get("email"),
        dateOfBirth: form.get("dateOfBirth"),
        programmeId: form.get("programmeId"),
        academicYear: Number(form.get("academicYear")),
        enrolmentStatus: form.get("enrolmentStatus"),
        createLogin,
        initialPassword: createLogin ? form.get("initialPassword") : undefined,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not create student.");
      return;
    }
    const data = await response.json();
    router.push(`/students/${data.student.id}`);
    closeDialog();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" autoComplete="name" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-describedby="email-help" />
          <p id="email-help" className="text-xs text-muted-foreground">Must be unique — also used for the student login.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="dateOfBirth">Date of birth</Label>
          <Input id="dateOfBirth" name="dateOfBirth" type="date" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="programmeId">Programme</Label>
          <Select name="programmeId" required defaultValue={programmes[0]?.id}>
            <SelectTrigger id="programmeId">
              <SelectValue placeholder="Choose a programme" />
            </SelectTrigger>
            <SelectContent>
              {programmes.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} — {formatMoney(p.defaultFee)}/year
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="academicYear">Academic year</Label>
          <Input id="academicYear" name="academicYear" type="number" min={2000} max={2100} defaultValue={new Date().getFullYear()} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="enrolmentStatus">Enrolment status</Label>
          <Select name="enrolmentStatus" defaultValue="Enrolled">
            <SelectTrigger id="enrolmentStatus">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-3 rounded-lg border p-4">
        <label className="flex items-start gap-2.5 text-sm font-medium">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={createLogin}
            onChange={(e) => setCreateLogin(e.target.checked)}
          />
          Create a login account for this student
        </label>
        {createLogin && (
          <div className="space-y-2">
            <Label htmlFor="initialPassword">Initial password</Label>
            <Input
              id="initialPassword"
              name="initialPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required={createLogin}
              aria-describedby="initial-password-help"
            />
            <p id="initial-password-help" className="text-xs text-muted-foreground">
              At least 8 characters. Share it with the student securely — you can reset it later from their record.
            </p>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create student"}</Button>
        <Button type="button" variant="ghost" asChild>
          <Link href="/students">Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

export interface EditableStudent {
  id: string;
  fullName: string;
  email: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  programmeId: string;
  academicYear: number;
}

/**
 * Correct a student's record after enrolment. Status changes stay on the
 * dedicated status endpoint (with history); the Student ID never changes.
 */
export function EditStudentForm({
  student,
  programmes,
}: {
  student: EditableStudent;
  programmes: ProgrammeOption[];
}) {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: form.get("fullName"),
        email: form.get("email"),
        dateOfBirth: form.get("dateOfBirth"),
        programmeId: form.get("programmeId"),
        academicYear: Number(form.get("academicYear")),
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
      key={`${student.fullName}|${student.email}|${student.dateOfBirth}|${student.programmeId}|${student.academicYear}`}
      onSubmit={onSubmit}
      className="space-y-4"
    >
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="edit-fullName">Full name</Label>
        <Input id="edit-fullName" name="fullName" autoComplete="name" required defaultValue={student.fullName} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-email">Email</Label>
        <Input id="edit-email" name="email" type="email" autoComplete="email" required defaultValue={student.email} aria-describedby="edit-email-help" />
        <p id="edit-email-help" className="text-xs text-muted-foreground">
          Must be unique. If this student has a login, it moves to the new email address too.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-dateOfBirth">Date of birth</Label>
        <Input id="edit-dateOfBirth" name="dateOfBirth" type="date" required defaultValue={student.dateOfBirth} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-programmeId">Programme</Label>
        <Select key={student.programmeId} name="programmeId" required defaultValue={student.programmeId}>
          <SelectTrigger id="edit-programmeId">
            <SelectValue placeholder="Choose a programme" />
          </SelectTrigger>
          <SelectContent>
            {programmes.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} — {formatMoney(p.defaultFee)}/year
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Existing fee charges keep the programme they were assigned under.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-academicYear">Academic year</Label>
        <Input id="edit-academicYear" name="academicYear" type="number" min={2000} max={2100} required defaultValue={student.academicYear} aria-describedby="edit-year-help" />
        <p id="edit-year-help" className="text-xs text-muted-foreground">The student&apos;s ID stays the same — IDs are never reissued.</p>
      </div>
      <Button type="submit" variant="outline" className="w-full" disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
