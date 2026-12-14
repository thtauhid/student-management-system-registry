import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { classify } from "@/lib/classify";

const gradeSchema = z.object({
  assessmentId: z.string().min(1),
  studentId: z.string().min(1),
  score: z.number().int().min(0).max(100),
});

export async function GET(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const assessmentId = new URL(request.url).searchParams.get("assessmentId");
  const grades = await db.grade.findMany({
    where: assessmentId ? { assessmentId } : {},
    include: { student: { select: { id: true, studentId: true, fullName: true } }, assessment: true },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({
    grades: grades.map((g) => ({ ...g, classification: classify(g.score) })),
  });
}

export async function PUT(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, gradeSchema);
  if ("response" in parsed) return parsed.response;
  const { assessmentId, studentId, score } = parsed.data;

  // Independent lookups — run in parallel instead of a waterfall
  // (fetching-data guide: parallel data fetching with Promise.all).
  const [assessment, student, submission, existing] = await Promise.all([
    db.assessment.findUnique({ where: { id: assessmentId } }),
    db.student.findUnique({ where: { id: studentId } }),
    db.submission.findUnique({
      where: { assessmentId_studentId: { assessmentId, studentId } },
    }),
    db.grade.findUnique({
      where: { assessmentId_studentId: { assessmentId, studentId } },
    }),
  ]);
  if (!assessment) return errorResponse("Assessment not found", 404);
  if (!student) return errorResponse("Student not found", 404);
  if (!submission) {
    return errorResponse("Student has not submitted this assessment — there is nothing to grade", 400);
  }

  const grade = existing
    ? await db.grade.update({
        where: { id: existing.id },
        data: { score, enteredByUserId: auth.user.id },
      })
    : await db.grade.create({
        data: { assessmentId, studentId, score, enteredByUserId: auth.user.id },
      });

  const classification = classify(score);
  await logAudit(
    auth.user,
    existing ? "GRADE_UPDATED" : "GRADE_ENTERED",
    "Grade",
    grade.id,
    existing
      ? `Grade for ${student.fullName} (${student.studentId}) — ${assessment.module} ${assessment.title} changed ${existing.score} → ${score} (${classification})`
      : `Grade entered for ${student.fullName} (${student.studentId}) — ${assessment.module} ${assessment.title}: ${score} (${classification})${grade.published ? "" : " (withheld)"}`,
  );
  return NextResponse.json({ grade: { ...grade, classification } });
}
