import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { classify } from "@/lib/classify";
import { StatusBadge } from "@/components/status-badge";
import { GradeSaveForm, PublishToggleButton } from "@/components/grade-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Submission — Registry" };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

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

export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const submission = await db.submission.findUnique({
    where: { id },
    include: {
      student: { include: { programme: true } },
      assessment: true,
      versions: { orderBy: { submittedAt: "desc" } },
      grade: true,
    },
  });
  if (!submission) notFound();

  const latest = submission.versions[0];
  const totalVersions = submission.versions.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {submission.assessment.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {submission.assessment.module} · Submitted by{" "}
            <Link href={`/students/${submission.student.id}`} className="text-primary hover:underline">
              {submission.student.fullName}
            </Link>{" "}
            ({submission.student.studentId})
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={`/assessments/${submission.assessment.id}`}>View assessment</Link>
          </Button>
          <Button asChild>
            <Link href={`/results?assessmentId=${submission.assessment.id}`}>Open in Results</Link>
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Submitted files</CardTitle>
              <CardDescription>
                Every upload for this submission, newest first. Resubmissions keep earlier versions;
                only the current version counts for grading.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Version</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Open</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submission.versions.map((version, index) => (
                    <TableRow key={version.id}>
                      <TableCell className="whitespace-nowrap">
                        v{totalVersions - index}
                        {index === 0 && (
                          <Badge variant="outline" className="ml-2 border-emerald-200 bg-emerald-50 text-emerald-700">Current</Badge>
                        )}
                      </TableCell>
                      <TableCell className="min-w-[160px] whitespace-normal">
                        <a
                          href={`/api/submissions/${submission.id}/file?version=${version.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="break-words font-medium text-primary hover:underline"
                        >
                          {version.fileName}
                        </a>
                        <span className="block text-xs text-muted-foreground break-all">{version.mimeType}</span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDateTime(version.submittedAt)}</TableCell>
                      <TableCell className="tabular-nums">{formatSize(version.fileSize)}</TableCell>
                      <TableCell>
                        {version.isLate ? (
                          <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Late</Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">On time</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <a href={`/api/submissions/${submission.id}/file?version=${version.id}`} target="_blank" rel="noreferrer">
                            View
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="mt-4 text-xs text-muted-foreground">
                The late flag was set when each file was uploaded and does not change if the deadline is later edited.
                Deadline was {formatDateTime(submission.assessment.deadline)}.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Grade</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {submission.grade ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-3xl font-extrabold tracking-tight">
                    {submission.grade.score}
                    <span className="text-sm font-medium text-muted-foreground">/100</span>
                  </span>
                  {classificationBadge(submission.grade.score)}
                  {submission.grade.published ? (
                    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Published</Badge>
                  ) : (
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Withheld from student</Badge>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No grade entered yet — enter one below.</p>
              )}
              <div className="border-t pt-4">
                <GradeSaveForm
                  assessmentId={submission.assessmentId}
                  studentId={submission.studentId}
                  studentName={submission.student.fullName}
                  initialScore={submission.grade?.score ?? null}
                />
              </div>
              {submission.grade && (
                <div className="flex items-center justify-between border-t pt-4">
                  <span className="text-sm text-muted-foreground">Student visibility</span>
                  <PublishToggleButton
                    assessmentId={submission.assessmentId}
                    studentId={submission.studentId}
                    published={submission.grade.published}
                  />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Saving a grade does not publish it — use the visibility toggle above (or bulk-publish from Results).
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Student</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium">
                  <Link href={`/students/${submission.student.id}`} className="text-primary hover:underline">
                    {submission.student.fullName}
                  </Link>
                </dd>
                <dt className="text-muted-foreground">Student ID</dt>
                <dd className="font-mono font-medium">{submission.student.studentId}</dd>
                <dt className="text-muted-foreground">Programme</dt>
                <dd className="font-medium">{submission.student.programme.name}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd><StatusBadge status={submission.student.enrolmentStatus} /></dd>
                <dt className="text-muted-foreground">First submitted</dt>
                <dd className="font-medium">{formatDateTime(submission.firstSubmittedAt)}</dd>
                <dt className="text-muted-foreground">Versions</dt>
                <dd className="font-medium">{totalVersions}</dd>
                <dt className="text-muted-foreground">Current file</dt>
                <dd className="font-medium">{latest?.fileName ?? "—"}</dd>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
