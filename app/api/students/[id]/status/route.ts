import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const statusSchema = z.object({
  toStatus: z.enum(["Enrolled", "Deferred", "Withdrawn", "Completed"]),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, ctx: RouteContext<"/api/students/[id]/status">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, statusSchema);
  if ("response" in parsed) return parsed.response;
  const { toStatus, reason } = parsed.data;

  const student = await db.student.findUnique({ where: { id } });
  if (!student) return errorResponse("Student not found", 404);
  if (student.enrolmentStatus === toStatus) {
    return errorResponse(`Student is already ${toStatus}`, 400);
  }

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.student.update({ where: { id }, data: { enrolmentStatus: toStatus } });
    await tx.studentStatusHistory.create({
      data: {
        studentId: id,
        fromStatus: student.enrolmentStatus,
        toStatus,
        reason: reason || null,
        changedByUserId: auth.user.id,
      },
    });
    return next;
  });

  await logAudit(
    auth.user,
    "STATUS_CHANGED",
    "Student",
    id,
    `${student.fullName} (${student.studentId}) status changed ${student.enrolmentStatus} → ${toStatus}${reason ? ` (${reason})` : ""}`,
  );
  return NextResponse.json({ student: updated });
}
