"use client";

import { useActionDialogClose } from "@/components/action-dialog";
import { useState } from "react";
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
import { isoDatePlusDays, isoToday } from "@/lib/time";

export interface StudentOption {
  id: string;
  studentId: string;
  fullName: string;
  /** Programme default fee — used to prefill the assign-fee amount. */
  defaultFee?: string;
}

function StudentSelect({ id, students, presetStudentId, onStudentChange }: { id: string; students?: StudentOption[]; presetStudentId?: string; onStudentChange?: (studentId: string) => void }) {
  if (presetStudentId) return <input type="hidden" name="studentId" value={presetStudentId} />;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Student</Label>
      <Select name="studentId" required onValueChange={onStudentChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Choose a student" />
        </SelectTrigger>
        <SelectContent>
          {students?.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.studentId} — {s.fullName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function AssignFeeForm({
  students,
  presetStudentId,
  defaultAmount,
  defaultDescription,
}: {
  students?: StudentOption[];
  presetStudentId?: string;
  defaultAmount?: string;
  defaultDescription?: string;
}) {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState(defaultAmount ?? "");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/fees/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: form.get("studentId"),
        amount: form.get("amount"),
        dueDate: form.get("dueDate"),
        description: form.get("description") || undefined,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not assign fee.");
      return;
    }
    closeDialog();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <StudentSelect
        id="assign-student"
        students={students}
        presetStudentId={presetStudentId}
        onStudentChange={(studentId) => {
          const selected = students?.find((s) => s.id === studentId);
          if (selected?.defaultFee) setAmount(selected.defaultFee);
        }}
      />
      <div className="space-y-2">
        <Label htmlFor="assign-amount">Amount (£)</Label>
        <Input id="assign-amount" name="amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="9250.00" />
        <p className="text-xs text-muted-foreground">Defaults to the programme fee. One fee of the same description per student per year — duplicates are rejected.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="assign-due">Due date</Label>
        <Input id="assign-due" name="dueDate" type="date" required defaultValue={isoDatePlusDays(30)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="assign-description">Description</Label>
        <Input id="assign-description" name="description" defaultValue={defaultDescription} placeholder="Programme tuition for the academic year" />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Assigning…" : "Assign fee"}</Button>
    </form>
  );
}

export function RecordPaymentForm({
  students,
  presetStudentId,
}: {
  students?: StudentOption[];
  presetStudentId?: string;
}) {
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
    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: form.get("studentId"),
        amount: form.get("amount"),
        paidAt: form.get("paidAt") || undefined,
        reference: form.get("reference"),
        method: form.get("method") || undefined,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not record payment.");
      return;
    }
    formEl.reset();
    closeDialog();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <StudentSelect id="payment-student" students={students} presetStudentId={presetStudentId} />
      <div className="space-y-2">
        <Label htmlFor="payment-amount">Amount (£)</Label>
        <Input id="payment-amount" name="amount" required inputMode="decimal" placeholder="1000.00" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="payment-date">Payment date</Label>
        <Input id="payment-date" name="paidAt" type="date" defaultValue={isoToday()} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="payment-reference">Reference number</Label>
        <Input id="payment-reference" name="reference" required aria-describedby="payment-reference-help" placeholder="e.g. REF-9102" />
        <p id="payment-reference-help" className="text-xs text-muted-foreground">Must be unique — duplicate references are rejected.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="payment-method">Method</Label>
        <Select name="method" defaultValue="Bank transfer">
          <SelectTrigger id="payment-method">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["Bank transfer", "Card", "Cash", "Cheque"].map((m) => (
              <SelectItem key={m} value={m}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Recording…" : "Record payment"}</Button>
    </form>
  );
}
