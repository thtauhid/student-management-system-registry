import type { Metadata } from "next";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { classify } from "@/lib/classify";
import { GradeSaveForm, PublishToggleButton, BulkPublishButton } from "@/components/grade-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Results — Registry" };

function classificationBadge(score: number) {
  const label = classify(score);
  const styles: Record<string, string> = {
    Distinction: "border-emerald-300 bg-emerald-100 font-semibold text-emerald-800",
    Merit: "border-violet-200 bg-violet-50 text-violet-700",
    Pass: "border-blue-200 bg-blue-50 text-blue-700",
    "Not passed": "border-red-200 bg-red-50 text-red-700",
  };
  return <Badge variant="outline" className={styles[label]}>{label}</Badge>;
}

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ assessmentId?: string }> }) {
  const params = await searchParams;
  const assessments = await db.assessment.findMany({ orderBy: { deadline: "asc" } });

  const selected =
    assessments.find((a) => a.id === params.assessmentId) ?? assessments[0] ?? null;

  const submissions = selected
    ? await db.submission.findMany({
        where: { assessmentId: selected.id },
        include: {
          student: true,
          versions: { orderBy: { submittedAt: "desc" } },
          grade: true,
        },
        orderBy: { firstSubmittedAt: "asc" },
      })
    : [];

  // Students who have not submitted this assessment cannot be graded.
  const submittedIds = new Set(submissions.map((s) => s.studentId));
  const notSubmitted = selected
    ? await db.student.findMany({ where: { id: { notIn: [...submittedIds] } }, orderBy: { fullName: "asc" } })
    : [];

  const unpublishedCount = submissions.filter((s) => s.grade && !s.grade.published).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Results</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter a grade out of 100 for each submission, then publish per student — or publish the whole assessment at once and withhold individuals afterwards.
        </p>
      </div>

      {assessments.length === 0 ? (
        <p className="rounded-lg border bg-card p-8 text-center text-muted-foreground">
          No assessments exist yet. Create one under Assessments first.
        </p>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <form method="get" action="/results" className="flex min-w-0 flex-wrap items-end gap-3">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="assessmentId">Assessment</Label>
                  <select
                    id="assessmentId"
                    name="assessmentId"
                    defaultValue={selected?.id}
                    className="h-9 max-w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {assessments.map((a) => (
                      <option key={a.id} value={a.id}>{a.module} — {a.title}</option>
                    ))}
                  </select>
                </div>
                <Button type="submit" variant="outline" size="sm">Load</Button>
              </form>
            </CardContent>
          </Card>

          {selected && (
            <>
              <Alert>
                <AlertTitle>Bulk publish</AlertTitle>
                <AlertDescription>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="max-w-2xl">
                      Publishing sets every entered grade on this assessment to Published. You can still withhold
                      individual students afterwards — their marksheet updates immediately.
                    </span>
                    <BulkPublishButton assessmentId={selected.id} unpublishedCount={unpublishedCount} />
                  </div>
                </AlertDescription>
              </Alert>

              <Card>
                <CardHeader>
                  <CardTitle>Grades for {selected.module} {selected.title}</CardTitle>
                  <CardDescription>
                    Deadline {formatDateTime(selected.deadline)} · Classification: Distinction 70+, Merit 60+, Pass 40+. Students only ever see grades marked Published.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Grade (0–100)</TableHead>
                        <TableHead>Classification</TableHead>
                        <TableHead>Visibility</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map((sub) => {
                        const latest = sub.versions[0];
                        const grade = sub.grade;
                        return (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <span className="font-medium">{sub.student.fullName}</span>
                              <span className="block font-mono text-xs text-muted-foreground">{sub.student.studentId}</span>
                            </TableCell>
                            <TableCell>
                              {latest ? (
                                latest.isLate ? (
                                  <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Late</Badge>
                                ) : (
                                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">On time</Badge>
                                )
                              ) : "—"}
                            </TableCell>
                            <TableCell>
                              <GradeSaveForm
                                // Remount when the saved score changes so the
                                // uncontrolled-by-prop input cannot go stale.
                                key={`${selected.id}:${sub.studentId}:${grade?.score ?? "none"}`}
                                assessmentId={selected.id}
                                studentId={sub.studentId}
                                studentName={sub.student.fullName}
                                initialScore={grade?.score ?? null}
                                showClassificationPreview={false}
                              />
                            </TableCell>
                            <TableCell>{grade ? classificationBadge(grade.score) : <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell>
                              {grade ? (
                                grade.published ? (
                                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Published</Badge>
                                ) : (
                                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Withheld</Badge>
                                )
                              ) : (
                                <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Not entered</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {grade ? (
                                <PublishToggleButton assessmentId={selected.id} studentId={sub.studentId} published={grade.published} />
                              ) : (
                                <span className="text-xs text-muted-foreground">Save a grade first</span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {notSubmitted.map((student) => (
                        <TableRow key={student.id} className="text-muted-foreground">
                          <TableCell>
                            <span className="font-medium">{student.fullName}</span>
                            <span className="block font-mono text-xs">{student.studentId}</span>
                          </TableCell>
                          <TableCell colSpan={5}>
                            <Badge variant="outline">Not submitted</Badge>{" "}
                            <span className="text-xs">No submission — cannot be graded until work is turned in</span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
