import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getStudentDetail, balanceInfoFor } from "@/lib/queries";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { classify } from "@/lib/classify";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "My Overview" };

export default async function MyOverviewPage() {
  const session = await getSession();
  if (!session?.studentId) notFound();

  const [student, upcoming, publishedResults] = await Promise.all([
    getStudentDetail(session.studentId),
    db.assessment.findMany({
      where: { deadline: { gte: new Date() } },
      include: {
        submissions: { where: { studentId: session.studentId }, include: { versions: { orderBy: { submittedAt: "desc" } } } },
      },
      orderBy: { deadline: "asc" },
      take: 3,
    }),
    db.grade.findMany({
      where: { studentId: session.studentId, published: true },
      include: { assessment: true },
      orderBy: { publishedAt: "desc" },
    }),
  ]);
  if (!student) notFound();

  const info = balanceInfoFor(student);
  const latestPublished = publishedResults[0] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hello, {student.fullName.split(" ")[0]}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {student.studentId} · {student.programme.name} <StatusBadge status={student.enrolmentStatus} />
        </p>
      </div>

      {latestPublished && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 flex-none" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <strong>Your {latestPublished.assessment.module} {latestPublished.assessment.title} result is published</strong>
            {" "}— {latestPublished.score} ({classify(latestPublished.score)}).
          </p>
          <Button size="sm" variant="outline" asChild>
            <Link href="/my/marksheet">View marksheet</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding balance</CardDescription>
            <CardTitle className={`text-2xl ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</CardTitle>
            <CardDescription>
              {info.overdue
                ? `Overdue — due ${info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}`
                : info.balance.greaterThan(0)
                  ? `Due ${info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}`
                  : "Nothing outstanding"}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Next deadline</CardDescription>
            <CardTitle className="text-2xl">{upcoming[0] ? formatDate(upcoming[0].deadline) : "—"}</CardTitle>
            <CardDescription>{upcoming[0] ? `${upcoming[0].module} ${upcoming[0].title}` : "No upcoming deadlines"}</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Published results</CardDescription>
            <CardTitle className="text-2xl">{publishedResults.length}</CardTitle>
            <CardDescription>{publishedResults[0] ? `Latest: ${classify(publishedResults[0].score)}` : "None published yet"}</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Submissions</CardDescription>
            <CardTitle className="text-2xl">{student.submissions.length}</CardTitle>
            <CardDescription>
              {student.submissions.filter((s) => s.versions[0]?.isLate).length} late ·{" "}
              {student.submissions.filter((s) => s.versions[0] && !s.versions[0].isLate).length} on time
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming deadlines</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcoming.length === 0 && <p className="text-sm text-muted-foreground">No upcoming deadlines.</p>}
            {upcoming.map((a) => {
              const submitted = a.submissions[0]?.versions[0];
              return (
                <div key={a.id} className="flex flex-wrap items-center gap-2 border-b pb-3 last:border-0 last:pb-0">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{a.module} {a.title}</span>
                    <span className="block text-sm text-muted-foreground">Due {formatDateTime(a.deadline)}</span>
                  </span>
                  {submitted ? (
                    submitted.isLate ? (
                      <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Turned in late</Badge>
                    ) : (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Turned in</Badge>
                    )
                  ) : (
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/my/submissions/${a.id}`}>Submit work</Link>
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your fees at a glance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="grid grid-cols-[150px_1fr] gap-y-2 text-sm">
              <dt className="text-muted-foreground">Charged</dt>
              <dd className="font-medium tabular-nums">{formatMoney(info.charged)}</dd>
              <dt className="text-muted-foreground">Paid</dt>
              <dd className="font-medium tabular-nums">{formatMoney(info.paid)}</dd>
              <dt className="text-muted-foreground">Outstanding</dt>
              <dd className={`font-semibold tabular-nums ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</dd>
              <dt className="text-muted-foreground">Due date</dt>
              <dd className="font-medium">{info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}</dd>
            </dl>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/my/fees">See fee details</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
