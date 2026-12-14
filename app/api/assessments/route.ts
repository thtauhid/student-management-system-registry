import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const createAssessmentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  module: z.string().trim().min(2).max(120),
  deadline: z.string().min(16).refine(isValidCalendarDate, "Deadline is not a real calendar date"),
});

function parseDeadline(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET() {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const assessments = await db.assessment.findMany({
    include: { _count: { select: { submissions: true } } },
    orderBy: { deadline: "asc" },
  });
  return NextResponse.json({ assessments });
}

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, createAssessmentSchema);
  if ("response" in parsed) return parsed.response;
  const deadline = parseDeadline(parsed.data.deadline);
  if (!deadline) return errorResponse("Invalid deadline", 400);

  const assessment = await db.assessment.create({
    data: {
      title: parsed.data.title,
      module: parsed.data.module,
      deadline,
      createdByUserId: auth.user.id,
    },
  });
  await logAudit(auth.user, "ASSESSMENT_CREATED", "Assessment", assessment.id, `Assessment created: ${assessment.module} ${assessment.title} (deadline ${deadline.toISOString()})`);
  return NextResponse.json({ assessment }, { status: 201 });
}
