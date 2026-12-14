import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { classify } from "@/lib/classify";
import { EditAssessmentForm } from "@/components/assessment-form";
import { ActionDialog } from "@/components/action-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Assessment Detail — Registry" };

export default async function AssessmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [assessment, allStudents] = await Promise.all([
    db.assessment.findUnique({
      where: { id },
      include: {
        submissions: {
          include: {
            student: true,
            versions: { orderBy: { submittedAt: "desc" } },
            grade: true,
          },
          orderBy: { firstSubmittedAt: "asc" },
        },
      },
    }),
    db.student.findMany({ orderBy: { fullName: "asc" } }),
  ]);
  if (!assessment) notFound();

  const submittedIds = new Set(assessment.submissions.map((s) => s.studentId));
  const missing = allStudents.filter((s) => !submittedIds.has(s.id));
  const awaitingGrade = assessment.submissions.filter((s) => !s.grade);
  const pct = allStudents.length ? Math.min(100, Math.round((assessment.submissions.length / allStudents.length) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{assessment.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {assessment.module} · Deadline {formatDateTime(assessment.deadline)} · {assessment.submissions.length} of {allStudents.length} students have submitted
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ActionDialog
            title="Edit assessment"
            description="Correct the title or module, or move the deadline. Late flags on work already turned in do not change."
            triggerLabel="Edit assessment"
            triggerVariant="outline"
          >
            <EditAssessmentForm
              assessmentId={assessment.id}
              currentTitle={assessment.title}
              currentModule={assessment.module}
              currentDeadline={assessment.deadline.toISOString()}
            />
          </ActionDialog>
          <Button variant="outline" asChild>
            <a href="/api/exports/submissions">Export submissions CSV</a>
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Submission progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-2.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Submission progress">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {assessment.submissions.length} submitted · {missing.length} not yet submitted
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                Resubmissions replace the current file and keep a version history. The late flag is set when the file is
                uploaded and does not change if the deadline is later edited.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Submissions</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Current file</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assessment.submissions.map((sub) => {
                    const latest = sub.versions[0];
                    return (
                      <TableRow key={sub.id}>
                        <TableCell>
                          <Link href={`/submissions/${sub.id}`} className="font-medium text-primary hover:underline">{sub.student.fullName}</Link>
                          <span className="block font-mono text-xs text-muted-foreground">{sub.student.studentId}</span>
                        </TableCell>
                        <TableCell>
                          {latest ? (
                            <a href={`/api/submissions/${sub.id}/file`} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                              {latest.fileName}
                            </a>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {latest ? (
                            <>
                              {formatDateTime(latest.submittedAt)}{" "}
                              {latest.isLate ? (
                                <Badge variant="outline" className="ml-1 border-red-200 bg-red-50 text-red-700">Late</Badge>
                              ) : (
                                <Badge variant="outline" className="ml-1 border-emerald-200 bg-emerald-50 text-emerald-700">On time</Badge>
                              )}
                              {sub.versions.length > 1 && (
                                <span className="block text-xs text-muted-foreground">v{sub.versions.length} (incl. resubmissions)</span>
                              )}
                            </>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {sub.grade ? (
                            <>
                              <span className="font-semibold tabular-nums">{sub.grade.score}</span>{" "}
                              <Badge variant="outline">{classify(sub.grade.score)}</Badge>{" "}
                              {sub.grade.published ? (
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Published</Badge>
                              ) : (
                                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Withheld</Badge>
                              )}
                            </>
                          ) : (
                            <Button size="sm" asChild>
                              <Link href={`/results?assessmentId=${assessment.id}`}>Enter grade</Link>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {missing.map((student) => (
                    <TableRow key={student.id} className="text-muted-foreground">
                      <TableCell>
                        <span className="font-medium">{student.fullName}</span>
                        <span className="block font-mono text-xs">{student.studentId}</span>
                      </TableCell>
                      <TableCell colSpan={3}>
                        <Badge variant="outline">Not submitted</Badge>{" "}
                        <span className="text-xs">— can still submit late; it will be flagged</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Grading queue</CardTitle>
              <CardDescription>Submitted work with no grade yet.</CardDescription>
            </CardHeader>
            <CardContent>
              {awaitingGrade.length === 0 ? (
                <p className="text-sm text-muted-foreground">Everything submitted has been graded.</p>
              ) : (
                <ul className="space-y-2">
                  {awaitingGrade.map((sub) => (
                    <li key={sub.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium">{sub.student.fullName}</span>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/results?assessmentId=${assessment.id}`}>Enter grade</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
