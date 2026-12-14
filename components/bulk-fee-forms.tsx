"use client";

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

export interface BulkProgrammeOption {
  id: string;
  code: string;
  name: string;
  defaultFee: string;
}

type BulkAudience = "enrolled" | "enrolled_deferred";

export function BulkAssignFeeForm({ programmes }: { programmes: BulkProgrammeOption[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [programmeId, setProgrammeId] = useState("");
  const [academicYear, setAcademicYear] = useState(isoToday().slice(0, 4));
  const [audience, setAudience] = useState<BulkAudience>("enrolled");
  const [amount, setAmount] = useState("");

  const selectedProgramme = programmes.find((programme) => programme.id === programmeId);
  const descriptionPlaceholder = selectedProgramme
    ? `Leave blank for '${selectedProgramme.name} ${academicYear || isoToday().slice(0, 4)} tuition'`
    : "Leave blank for '<Programme> <Year> tuition'";

  function handleProgrammeChange(value: string) {
    setProgrammeId(value);
    const programme = programmes.find((item) => item.id === value);
    setAmount(programme?.defaultFee ?? "");
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/fees/bulk-assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        programmeId,
        academicYear: Number(academicYear),
        audience,
        amount,
        dueDate: form.get("dueDate"),
        description: form.get("description") || undefined,
      }),
    }).catch(() => null);
    setBusy(false);
    const data = await response?.json().catch(() => ({}));
    if (!response?.ok) {
      setError(typeof data?.error === "string" ? data.error : "Could not assign fees.");
      return;
    }
    setResult(
      `Assigned to ${data.assigned ?? 0} students · ${data.skipped ?? 0} already had this fee (skipped)`,
    );
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {result && <p role="status" className="text-sm font-medium text-emerald-700">{result}</p>}
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-programme">Programme</Label>
        <Select name="programmeId" required onValueChange={handleProgrammeChange}>
          <SelectTrigger id="bulk-assign-programme">
            <SelectValue placeholder="Choose a programme" />
          </SelectTrigger>
          <SelectContent>
            {programmes.map((programme) => (
              <SelectItem key={programme.id} value={programme.id}>
                {programme.code} — {programme.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-year">Academic year</Label>
        <Input
          id="bulk-assign-year"
          name="academicYear"
          type="number"
          required
          min={2000}
          max={2100}
          step={1}
          value={academicYear}
          onChange={(event) => setAcademicYear(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-audience">Audience</Label>
        <Select
          name="audience"
          defaultValue="enrolled"
          onValueChange={(value) => setAudience(value as BulkAudience)}
        >
          <SelectTrigger id="bulk-assign-audience">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="enrolled">Enrolled students only</SelectItem>
            <SelectItem value="enrolled_deferred">Enrolled + Deferred</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-amount">Amount (£)</Label>
        <Input
          id="bulk-assign-amount"
          name="amount"
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          placeholder="9250.00"
        />
        <p className="text-xs text-muted-foreground">Defaults to the programme fee. One fee of the same description per student per year — duplicates are skipped.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-due">Due date</Label>
        <Input id="bulk-assign-due" name="dueDate" type="date" required defaultValue={isoDatePlusDays(30)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-assign-description">Description</Label>
        <Input id="bulk-assign-description" name="description" placeholder={descriptionPlaceholder} />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Assigning…" : "Assign fee to cohort"}</Button>
    </form>
  );
}

export function BulkPaymentForm({ programmes }: { programmes: BulkProgrammeOption[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [programmeId, setProgrammeId] = useState("");
  const [academicYear, setAcademicYear] = useState(isoToday().slice(0, 4));
  const [audience, setAudience] = useState<BulkAudience>("enrolled");
  const [amount, setAmount] = useState("");
  const [referenceBase, setReferenceBase] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/payments/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        programmeId,
        academicYear: Number(academicYear),
        audience,
        amount,
        paidAt: form.get("paidAt") || undefined,
        method: form.get("method") || undefined,
        referenceBase,
      }),
    }).catch(() => null);
    setBusy(false);
    const data = await response?.json().catch(() => ({}));
    if (!response?.ok) {
      setError(typeof data?.error === "string" ? data.error : "Could not record payments.");
      return;
    }
    setResult(
      `Recorded payments for ${data.recorded ?? 0} students · ${data.skipped ?? 0} skipped (already paid or duplicate reference)`,
    );
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {result && <p role="status" className="text-sm font-medium text-emerald-700">{result}</p>}
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-programme">Programme</Label>
        <Select name="programmeId" required onValueChange={setProgrammeId}>
          <SelectTrigger id="bulk-payment-programme">
            <SelectValue placeholder="Choose a programme" />
          </SelectTrigger>
          <SelectContent>
            {programmes.map((programme) => (
              <SelectItem key={programme.id} value={programme.id}>
                {programme.code} — {programme.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-year">Academic year</Label>
        <Input
          id="bulk-payment-year"
          name="academicYear"
          type="number"
          required
          min={2000}
          max={2100}
          step={1}
          value={academicYear}
          onChange={(event) => setAcademicYear(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-audience">Audience</Label>
        <Select
          name="audience"
          defaultValue="enrolled"
          onValueChange={(value) => setAudience(value as BulkAudience)}
        >
          <SelectTrigger id="bulk-payment-audience">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="enrolled">Enrolled students only</SelectItem>
            <SelectItem value="enrolled_deferred">Enrolled + Deferred</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-amount">Amount (£)</Label>
        <Input
          id="bulk-payment-amount"
          name="amount"
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          placeholder="1000.00"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-date">Payment date</Label>
        <Input id="bulk-payment-date" name="paidAt" type="date" defaultValue={isoToday()} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-method">Method</Label>
        <Select name="method" defaultValue="Bank transfer">
          <SelectTrigger id="bulk-payment-method">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["Bank transfer", "Card", "Cash", "Cheque"].map((method) => (
              <SelectItem key={method} value={method}>{method}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bulk-payment-reference-base">Reference base</Label>
        <Input
          id="bulk-payment-reference-base"
          name="referenceBase"
          required
          maxLength={40}
          value={referenceBase}
          onChange={(event) => setReferenceBase(event.target.value)}
          aria-describedby="bulk-payment-reference-help"
          placeholder="e.g. INST1-2026"
        />
        <p id="bulk-payment-reference-help" className="text-xs text-muted-foreground">
          Each student gets a unique reference: {referenceBase.trim() ? `${referenceBase.trim()}-SMS-2026-0001` : "<BASE>-SMS-2026-0001"}
        </p>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Recording…" : "Record payments for cohort"}</Button>
    </form>
  );
}
