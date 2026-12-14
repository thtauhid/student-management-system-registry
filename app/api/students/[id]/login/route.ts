import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const createLoginSchema = z.object({ initialPassword: z.string().min(8) });

export async function POST(request: Request, ctx: RouteContext<"/api/students/[id]/login">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, createLoginSchema);
  if ("response" in parsed) return parsed.response;

  const student = await db.student.findUnique({ where: { id }, include: { user: true } });
  if (!student) return errorResponse("Student not found", 404);
  if (student.user) return errorResponse("This student already has a login account", 409);

  const emailTaken = await db.user.findUnique({ where: { email: student.email } });
  if (emailTaken) return errorResponse("A login account with this email already exists", 409);

  const user = await db.user.create({
    data: {
      email: student.email,
      passwordHash: await hashPassword(parsed.data.initialPassword),
      name: student.fullName,
      role: "STUDENT",
      studentId: student.id,
    },
  });
  await logAudit(auth.user, "LOGIN_CREATED", "Student", id, `Login account created for ${student.fullName} (${student.studentId})`);
  return NextResponse.json({ user: { id: user.id, email: user.email } }, { status: 201 });
}
