import type { Metadata } from "next";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Audit Log — Registry" };

const ACTIONS = [
  "STUDENT_CREATED",
  "STUDENT_UPDATED",
  "LOGIN_CREATED",
  "PASSWORD_RESET",
  "STATUS_CHANGED",
  "PROGRAMME_CREATED",
  "PROGRAMME_UPDATED",
  "FEE_ASSIGNED",
  "FEE_BULK_ASSIGNED",
  "PAYMENT_RECORDED",
  "PAYMENT_BULK_RECORDED",
  "ASSESSMENT_CREATED",
  "ASSESSMENT_UPDATED",
  "SUBMISSION_UPLOADED",
  "SUBMISSION_UNSUBMITTED",
  "GRADE_ENTERED",
  "GRADE_UPDATED",
  "RESULT_PUBLISHED",
  "RESULT_WITHHELD",
  "RESULT_BULK_PUBLISHED",
] as const;

const ACTION_LABELS: Record<string, string> = {
  STUDENT_CREATED: "Student created",
  STUDENT_UPDATED: "Student record updated",
  LOGIN_CREATED: "Login created",
  PASSWORD_RESET: "Password reset",
  STATUS_CHANGED: "Status changed",
  PROGRAMME_CREATED: "Programme created",
  PROGRAMME_UPDATED: "Programme updated",
  FEE_ASSIGNED: "Fee assigned",
  FEE_BULK_ASSIGNED: "Fees bulk-assigned",
  PAYMENT_RECORDED: "Payment recorded",
  PAYMENT_BULK_RECORDED: "Payments bulk-recorded",
  ASSESSMENT_CREATED: "Assessment created",
  ASSESSMENT_UPDATED: "Assessment updated",
  SUBMISSION_UPLOADED: "Submission uploaded",
  SUBMISSION_UNSUBMITTED: "Submission unsubmitted",
  GRADE_ENTERED: "Grade entered",
  GRADE_UPDATED: "Grade updated",
  RESULT_PUBLISHED: "Result published",
  RESULT_WITHHELD: "Result withheld",
  RESULT_BULK_PUBLISHED: "Results bulk-published",
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; actor?: string }> }) {
  const params = await searchParams;
  const entries = await db.auditLog.findMany({
    where: {
      ...(params.action && (ACTIONS as readonly string[]).includes(params.action) ? { action: params.action } : {}),
      ...(params.actor ? { actorEmail: { contains: params.actor, mode: "insensitive" as const } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Who did what, and when. Entries are written automatically when staff record payments, enter grades, publish
          results, or change enrolment status — students submitting work are recorded too.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{entries.length} entries</CardTitle>
          <CardDescription>Most recent first (up to 200 shown).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form method="get" action="/audit" className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="action">Action</Label>
              <select id="action" name="action" defaultValue={params.action ?? ""} className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
                <option value="">All actions</option>
                {ACTIONS.map((a) => (
                  <option key={a} value={a}>{ACTION_LABELS[a]}</option>
                ))}
              </select>
            </div>
            <div className="min-w-52 flex-1 space-y-1.5">
              <Label htmlFor="actor">Actor email</Label>
              <Input id="actor" name="actor" placeholder="e.g. amina@staff.local" defaultValue={params.actor ?? ""} />
            </div>
            <Button type="submit" variant="outline">Filter</Button>
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date &amp; time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap tabular-nums">{formatDateTime(entry.createdAt)}</TableCell>
                  <TableCell>
                    <span className="font-medium">{entry.actorEmail}</span>
                    <span className="block text-xs text-muted-foreground">{entry.actorRole === "STUDENT" ? "Student" : entry.actorRole === "STAFF" ? "Staff" : "System"}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{ACTION_LABELS[entry.action] ?? entry.action}</TableCell>
                  <TableCell className="whitespace-normal">{entry.summary}</TableCell>
                </TableRow>
              ))}
              {entries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No audit entries match these filters.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
