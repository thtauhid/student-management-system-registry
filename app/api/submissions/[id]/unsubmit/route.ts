import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, requireStudent } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { deleteUpload } from "@/lib/storage";

/**
 * Withdraw the latest submitted version (Classroom-style Unsubmit).
 * Blocked once staff have graded the work. If no version remains, the
 * submission itself is removed so the student can start again.
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/submissions/[id]/unsubmit">) {
  const auth = await requireStudent();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const submission = await db.submission.findFirst({
    where: { id, studentId: auth.studentId },
    include: { versions: { orderBy: { submittedAt: "desc" } }, grade: true, assessment: true },
  });
  if (!submission) return errorResponse("Submission not found", 404);
  if (submission.grade) return errorResponse("This work has already been graded and cannot be unsubmitted", 409);

  const latest = submission.versions[0];
  if (!latest) return errorResponse("Nothing to unsubmit", 400);

  if (submission.versions.length <= 1) {
    await db.submission.delete({ where: { id } });
  } else {
    await db.submissionVersion.delete({ where: { id: latest.id } });
  }
  await deleteUpload(latest.storagePath);

  await logAudit(
    auth.user,
    "SUBMISSION_UNSUBMITTED",
    "Submission",
    id,
    `${auth.user.name ?? auth.user.email} unsubmitted ${latest.fileName} for ${submission.assessment.module} ${submission.assessment.title}`,
  );
  return NextResponse.json({ ok: true });
}
