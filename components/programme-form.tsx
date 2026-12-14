"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProgrammeForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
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
    event.currentTarget.reset();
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
