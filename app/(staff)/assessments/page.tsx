import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { currentTime } from "@/lib/time";
import { formatDateTime } from "@/lib/format";
import { CreateAssessmentForm } from "@/components/assessment-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Assessments — Registry" };

export default async function AssessmentsPage() {
  const [assessments, totalStudents] = await Promise.all([
    db.assessment.findMany({
      include: { _count: { select: { submissions: true } } },
      orderBy: { deadline: "asc" },
    }),
    db.student.count(),
  ]);
  const now = currentTime().getTime();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assessments</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Coursework students submit against. Submissions stay open after the deadline and are flagged as late.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/api/exports/submissions">Export submissions CSV</a>
        </Button>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>All assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead className="w-48">Submissions</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">View</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments.map((a) => {
                  const closed = a.deadline.getTime() < now;
                  const pct = totalStudents ? Math.min(100, Math.round((a._count.submissions / totalStudents) * 100)) : 0;
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="whitespace-normal">
                        <span className="font-medium">{a.title}</span>
                        <span className="block text-xs text-muted-foreground">{a.module}</span>
                      </TableCell>
                      <TableCell>{formatDateTime(a.deadline)}</TableCell>
                      <TableCell>
                        <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Submissions for ${a.title}`}>
                          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="mt-1 block text-xs text-muted-foreground">{a._count.submissions}/{totalStudents} submitted</span>
                      </TableCell>
                      <TableCell>
                        {closed ? (
                          <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Closed · late accepted</Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Open</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/assessments/${a.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {assessments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No assessments yet — create the first one.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create assessment</CardTitle>
            <CardDescription>Students will see it immediately under Submit Work.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateAssessmentForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
