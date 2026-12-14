"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Create-login OR reset-password form for the student detail page. */
export function LoginAdminForm({
  studentId,
  mode,
}: {
  studentId: string;
  mode: "create" | "reset";
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const field = mode === "create" ? "initialPassword" : "newPassword";
    const endpoint = mode === "create" ? `/api/students/${studentId}/login` : `/api/students/${studentId}/password-reset`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: form.get(field) }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      const data = await response?.json().catch(() => ({}));
      setError(typeof data?.error === "string" ? data.error : "Could not save login.");
      return;
    }
    setDone(true);
    formEl.reset(); // never leave a just-set password sitting in the field
    router.refresh();
  }

  const fieldId = mode === "create" ? "login-initial-password" : "login-new-password";

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {done && (
        <p role="status" className="text-sm font-medium text-emerald-700">
          {mode === "create" ? "Login account created." : "Password updated."}
        </p>
      )}
      <div className="space-y-2">
        <Label htmlFor={fieldId}>{mode === "create" ? "Initial password" : "New password"}</Label>
        <Input
          id={fieldId}
          name={mode === "create" ? "initialPassword" : "newPassword"}
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>
      <Button type="submit" variant="outline" className="w-full" disabled={busy}>
        {busy ? "Saving…" : mode === "create" ? "Create login" : "Reset password"}
      </Button>
    </form>
  );
}
