import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const patchAssessmentSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    module: z.string().trim().min(2).max(120).optional(),
    deadline: z.string().min(16).refine(isValidCalendarDate, "Deadline is not a real calendar date").optional(),
  })
  .refine((v) => v.title !== undefined || v.module !== undefined || v.deadline !== undefined, {
    message: "Nothing to update",
  });

export async function GET(_request: Request, ctx: RouteContext<"/api/assessments/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const assessment = await db.assessment.findUnique({
    where: { id },
    include: {
      submissions: {
        include: {
          student: { select: { id: true, studentId: true, fullName: true } },
          versions: { orderBy: { submittedAt: "desc" } },
          grade: true,
        },
        orderBy: { firstSubmittedAt: "asc" },
      },
    },
  });
  if (!assessment) return errorResponse("Assessment not found", 404);
  return NextResponse.json({ assessment });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/assessments/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, patchAssessmentSchema);
  if ("response" in parsed) return parsed.response;

  const existing = await db.assessment.findUnique({ where: { id } });
  if (!existing) return errorResponse("Assessment not found", 404);

  let deadline: Date | undefined;
  if (parsed.data.deadline) {
    deadline = new Date(parsed.data.deadline);
    if (Number.isNaN(deadline.getTime())) return errorResponse("Invalid deadline", 400);
  }

  const updated = await db.assessment.update({
    where: { id },
    data: {
      title: parsed.data.title,
      module: parsed.data.module,
      deadline,
    },
  });

  // Note: past submissions keep the late flag snapshotted at upload time;
  // editing the deadline never relabels already-submitted work.
  await logAudit(
    auth.user,
    "ASSESSMENT_UPDATED",
    "Assessment",
    id,
    `Assessment updated: ${updated.module} ${updated.title}${deadline ? ` (deadline set to ${deadline.toISOString()})` : ""}`,
  );
  return NextResponse.json({ assessment: updated });
}
