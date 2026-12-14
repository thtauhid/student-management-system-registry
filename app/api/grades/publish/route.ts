import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { classify } from "@/lib/classify";

const publishSchema = z.object({
  assessmentId: z.string().min(1),
  studentId: z.string().min(1),
  published: z.boolean(),
});

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, publishSchema);
  if ("response" in parsed) return parsed.response;
  const { assessmentId, studentId, published } = parsed.data;

  const grade = await db.grade.findUnique({
    where: { assessmentId_studentId: { assessmentId, studentId } },
    include: { student: true, assessment: true },
  });
  if (!grade) return errorResponse("No grade recorded for this student and assessment", 404);
  if (grade.published === published) {
    return errorResponse(published ? "Result is already published" : "Result is already withheld", 400);
  }

  const updated = await db.grade.update({
    where: { id: grade.id },
    data: {
      published,
      publishedAt: published ? new Date() : null,
      publishedByUserId: published ? auth.user.id : null,
    },
  });

  await logAudit(
    auth.user,
    published ? "RESULT_PUBLISHED" : "RESULT_WITHHELD",
    "Grade",
    grade.id,
    `Result ${published ? "published" : "withheld"} for ${grade.student.fullName} (${grade.student.studentId}) — ${grade.assessment.module} ${grade.assessment.title}, grade ${grade.score} (${classify(grade.score)})`,
  );
  return NextResponse.json({ grade: updated });
}
