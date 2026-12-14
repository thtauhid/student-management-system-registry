"use client";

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
