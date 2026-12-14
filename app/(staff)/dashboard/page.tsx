import type { Metadata } from "next";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { listStudents, balanceInfoFor } from "@/lib/queries";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Dashboard — Registry" };

function agingBucket(days: number): string {
  if (days <= 30) return "1–30 days";
  if (days <= 60) return "31–60 days";
  return "61+ days";
}

export default async function DashboardPage() {
  const [students, assessments, ungradedCount, recentActivity] = await Promise.all([
    listStudents(),
    db.assessment.findMany({
      include: { submissions: { select: { id: true } }, grades: { select: { published: true } } },
      orderBy: { deadline: "asc" },
    }),
    db.submission.count({ where: { grade: null } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const zero = new Prisma.Decimal(0);
  const infos = students.map((student) => ({ student, info: balanceInfoFor(student) }));
  const totalOutstanding = infos.reduce((sum, { info }) => (info.balance.greaterThan(0) ? sum.plus(info.balance) : sum), zero);
  const overdueRows = infos
    .filter(({ info }) => info.overdue)
    .sort((a, b) => b.info.daysOverdue - a.info.daysOverdue);
  const totalOverdue = overdueRows.reduce((sum, { info }) => sum.plus(info.balance), zero);
  const byStatus = students.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.enrolmentStatus]: (acc[s.enrolmentStatus] ?? 0) + 1 }), {});

  const now = new Date();
  const closingSoon = assessments.filter((a) => a.deadline.getTime() >= now.getTime() && a.deadline.getTime() - now.getTime() <= 48 * 60 * 60 * 1000);
  const unpublishedCount = assessments.reduce(
    (sum, a) => sum + a.grades.filter((g) => !g.published).length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Registry Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Today&apos;s outstanding fees, submissions awaiting grades, and deadlines closing soon.
          </p>
        </div>
        <Button variant="outline" asChild>
          {/* Plain <a>: route handlers/downloads must not be prefetched via <Link>. */}
          <a href="/api/exports/students">Export students CSV</a>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total students</CardDescription>
            <CardTitle className="text-3xl">{students.length}</CardTitle>
            <CardDescription>
              {byStatus.Enrolled ?? 0} Enrolled · {byStatus.Deferred ?? 0} Deferred · {byStatus.Withdrawn ?? 0} Withdrawn · {byStatus.Completed ?? 0} Completed
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding balance</CardDescription>
            <CardTitle className="text-3xl">{formatMoney(totalOutstanding)}</CardTitle>
            <CardDescription>across {infos.filter(({ info }) => info.balance.greaterThan(0)).length} students</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overdue</CardDescription>
            <CardTitle className="text-3xl text-red-700">{formatMoney(totalOverdue)}</CardTitle>
            <CardDescription>{overdueRows.length} students need follow-up</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Ungraded submissions</CardDescription>
            <CardTitle className="text-3xl">{ungradedCount}</CardTitle>
            <CardDescription>awaiting a grade</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Overdue fees</CardTitle>
            <CardDescription>Oldest unpaid balance first. Aging is measured from the earliest unpaid due date.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Days overdue</TableHead>
                  <TableHead>Aging</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overdueRows.map(({ student, info }) => (
                  <TableRow key={student.id}>
                    <TableCell className="whitespace-normal">
                      <Link href={`/students/${student.id}`} className="font-medium hover:underline">{student.fullName}</Link>
                      <span className="block font-mono text-xs text-muted-foreground">{student.studentId}</span>
                    </TableCell>
                    <TableCell className="whitespace-normal text-right font-semibold tabular-nums">{formatMoney(info.balance)}</TableCell>
                    <TableCell className="whitespace-normal text-right tabular-nums">{info.daysOverdue} days</TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="inline-flex items-center gap-1.5 whitespace-normal text-sm font-medium text-slate-700">
                        <span
                          aria-hidden
                          className={`h-2 w-2 flex-none rounded-full ${
                            info.daysOverdue > 60 ? "bg-red-600" : info.daysOverdue > 30 ? "bg-orange-500" : "bg-amber-500"
                          }`}
                        />
                        {agingBucket(info.daysOverdue)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
                {overdueRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No overdue balances. Nice work.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <p className="mt-3 text-xs text-muted-foreground">61+ days: {overdueRows.filter(({ info }) => info.daysOverdue > 60).length === 0 ? "none" : overdueRows.filter(({ info }) => info.daysOverdue > 60).length}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Closing soon &amp; awaiting grades</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {closingSoon.map((a) => (
              <div key={a.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/assessments/${a.id}`} className="font-medium hover:underline">{a.module} {a.title}</Link>
                  <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Closes {formatDate(a.deadline)}</Badge>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={students.length ? Math.round((a.submissions.length / students.length) * 100) : 0} aria-valuemin={0} aria-valuemax={100} aria-label={`Submissions for ${a.title}`}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${students.length ? Math.min(100, (a.submissions.length / students.length) * 100) : 0}%` }} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{a.submissions.length}/{students.length} submitted</p>
              </div>
            ))}
            {closingSoon.length === 0 && <p className="text-sm text-muted-foreground">No assessments close in the next 48 hours.</p>}
            <div className="space-y-1 border-t pt-4 text-sm">
              <p><span className="font-semibold">{ungradedCount}</span> submissions are waiting to be graded.{" "}
                <Link href="/results" className="text-primary hover:underline">Open Results</Link></p>
              <p><span className="font-semibold">{unpublishedCount}</span> entered grades are still withheld from students.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Latest Registry actions. The full trail is in the <Link href="/audit" className="text-primary hover:underline">Audit Log</Link>.</CardDescription>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No activity recorded yet.</p>
          ) : (
            <ol className="relative ml-2 space-y-4 border-l pl-6">
              {recentActivity.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[29px] top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" aria-hidden />
                  <p className="text-sm font-medium">{entry.summary}</p>
                  <p className="text-xs text-muted-foreground">{entry.actorEmail} · {formatDateTime(entry.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
