import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { currentTime } from "@/lib/time";
import { SubmissionWorkCard, type SubmissionInfo } from "@/components/submission-work-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Assignment — My Space" };

export default async function AssignmentDetailPage({ params }: { params: Promise<{ assessmentId: string }> }) {
  const { assessmentId } = await params;
  const session = await getSession();
  if (!session?.studentId) notFound();
  const studentId = session.studentId;

  // Independent queries — parallel instead of a waterfall.
  const [assessment, submissionRow] = await Promise.all([
    db.assessment.findUnique({ where: { id: assessmentId } }),
    db.submission.findUnique({
      where: { assessmentId_studentId: { assessmentId, studentId } },
      include: {
        versions: { orderBy: { submittedAt: "desc" } },
        grade: true,
      },
    }),
  ]);
  if (!assessment) notFound();

  const submission: SubmissionInfo | null = submissionRow
    ? {
        id: submissionRow.id,
        versions: submissionRow.versions.map((v) => ({
          id: v.id,
          fileName: v.fileName,
          fileSize: v.fileSize,
          mimeType: v.mimeType,
          submittedAtIso: v.submittedAt.toISOString(),
          isLate: v.isLate,
        })),
        // Only published grades ever reach the student UI/API payload.
        grade: submissionRow.grade?.published ? { score: submissionRow.grade.score } : null,
      }
    : null;

  const deadlinePassed = assessment.deadline.getTime() < currentTime().getTime();

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        <Link href="/my/submissions" className="text-primary hover:underline">Classwork</Link> / {assessment.module} {assessment.title}
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{assessment.title}</CardTitle>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" aria-hidden />
              {deadlinePassed ? `Deadline was ${formatDateTime(assessment.deadline)}` : `Due ${formatDateTime(assessment.deadline)}`}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed">
              Complete the work for <strong>{assessment.title}</strong> ({assessment.module}) and turn in a single file.
              Your lecturers set the detailed brief for this assignment in class.
            </p>
            {deadlinePassed && (
              <Alert className="border-amber-300 bg-amber-50 text-amber-900">
                <AlertTitle>The deadline has passed</AlertTitle>
                <AlertDescription>
                  You can still turn in work — late submissions are accepted and visibly flagged as late on your record.
                </AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5 text-sm text-muted-foreground">
              <p>· PDF or DOCX only, up to 10 MB</p>
              <p>· One submission per assignment — replacing your file keeps earlier versions in your history</p>
              <p>· Once staff enter a grade, the submission is locked</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your work</CardTitle>
          </CardHeader>
          <CardContent>
            <SubmissionWorkCard
              assessment={{ id: assessment.id, deadlineIso: assessment.deadline.toISOString(), deadlinePassed }}
              submission={submission}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
