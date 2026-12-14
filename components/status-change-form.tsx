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

const STATUSES = ["Enrolled", "Deferred", "Withdrawn", "Completed"] as const;

export function StatusChangeForm({ studentId, currentStatus }: { studentId: string; currentStatus: string }) {
  const router = useRouter();
  const closeDialog = useActionDialogClose();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/students/${studentId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toStatus: form.get("toStatus"), reason: form.get("reason") || undefined }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not change status.");
      return;
    }
    closeDialog();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="space-y-2">
        <Label htmlFor="toStatus">Change enrolment status</Label>
        {/* key remounts the uncontrolled Select when currentStatus changes
            (e.g. after router.refresh()), so its value cannot go stale. */}
        <Select key={currentStatus} name="toStatus" required defaultValue={STATUSES.find((s) => s !== currentStatus)}>
          <SelectTrigger id="toStatus">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.filter((s) => s !== currentStatus).map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="statusReason">Reason (optional, stored in history)</Label>
        <Input id="statusReason" name="reason" placeholder="e.g. Returned after deferral" />
      </div>
      <Button type="submit" variant="outline" className="w-full" disabled={busy}>
        {busy ? "Saving…" : "Change status"}
      </Button>
    </form>
  );
}
