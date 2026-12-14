import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const resetSchema = z.object({ newPassword: z.string().min(8) });

export async function POST(request: Request, ctx: RouteContext<"/api/students/[id]/password-reset">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, resetSchema);
  if ("response" in parsed) return parsed.response;

  const student = await db.student.findUnique({ where: { id }, include: { user: true } });
  if (!student) return errorResponse("Student not found", 404);
  if (!student.user) return errorResponse("This student has no login account to reset", 400);

  await db.user.update({
    where: { id: student.user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  await logAudit(auth.user, "PASSWORD_RESET", "Student", id, `Login password reset for ${student.fullName} (${student.studentId})`);
  return NextResponse.json({ ok: true });
}
