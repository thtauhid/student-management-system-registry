import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getStudentDetail } from "@/lib/queries";

export async function GET(_request: Request, ctx: RouteContext<"/api/students/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const student = await getStudentDetail(id);
  if (!student) return errorResponse("Student not found", 404);
  return NextResponse.json({ student });
}

// Staff correction of a student's record after enrolment (typos in name,
// email, date of birth, programme or academic year). Enrolment status is
// deliberately NOT edited here — it goes through /status so every change
// lands in the status history. The generated Student ID never changes.
const updateStudentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().toLowerCase().email().optional(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD").refine(isValidCalendarDate, "Date of birth is not a real calendar date").optional(),
    programmeId: z.string().min(1).optional(),
    academicYear: z.number().int().min(2000).max(2100).optional(),
  })
  .refine(
    (v) =>
      v.fullName !== undefined ||
      v.email !== undefined ||
      v.dateOfBirth !== undefined ||
      v.programmeId !== undefined ||
      v.academicYear !== undefined,
    { message: "Nothing to update" },
  );

export async function PATCH(request: Request, ctx: RouteContext<"/api/students/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, updateStudentSchema);
  if ("response" in parsed) return parsed.response;
  const { fullName, email, dateOfBirth, programmeId, academicYear } = parsed.data;

  const student = await db.student.findUnique({
    where: { id },
    include: { programme: true, user: { select: { id: true, email: true } } },
  });
  if (!student) return errorResponse("Student not found", 404);

  let newProgrammeName: string | null = null;
  if (programmeId !== undefined && programmeId !== student.programmeId) {
    const programme = await db.programme.findUnique({ where: { id: programmeId } });
    if (!programme) return errorResponse("Programme not found", 400);
    newProgrammeName = programme.name;
  }

  if (email !== undefined && email !== student.email) {
    const emailTaken = await db.student.findFirst({ where: { email, id: { not: id } } });
    if (emailTaken) return errorResponse("A student with this email already exists", 409);
    // The linked login (if any) moves with the record, so its email must be free too.
    const userTaken = await db.user.findFirst({
      where: {
        email,
        ...(student.user ? { id: { not: student.user.id } } : {}),
      },
    });
    if (userTaken) {
      return errorResponse("A login account with this email already exists", 409);
    }
  }

  const changes: string[] = [];
  if (fullName !== undefined && fullName !== student.fullName) changes.push(`name ${student.fullName} → ${fullName}`);
  if (email !== undefined && email !== student.email) changes.push(`email ${student.email} → ${email}`);
  if (dateOfBirth !== undefined && dateOfBirth !== student.dateOfBirth.toISOString().slice(0, 10)) {
    changes.push(`date of birth ${student.dateOfBirth.toISOString().slice(0, 10)} → ${dateOfBirth}`);
  }
  if (newProgrammeName && programmeId !== student.programmeId) {
    changes.push(`programme ${student.programme.name} → ${newProgrammeName}`);
  }
  if (academicYear !== undefined && academicYear !== student.academicYear) {
    changes.push(`academic year ${student.academicYear} → ${academicYear}`);
  }

  if (changes.length === 0) return NextResponse.json({ student });

  let updated;
  try {
    updated = await db.$transaction(async (tx) => {
      const next = await tx.student.update({
        where: { id },
        data: {
          ...(fullName !== undefined ? { fullName } : {}),
          ...(email !== undefined ? { email } : {}),
          ...(dateOfBirth !== undefined ? { dateOfBirth: new Date(dateOfBirth) } : {}),
          ...(programmeId !== undefined ? { programmeId } : {}),
          ...(academicYear !== undefined ? { academicYear } : {}),
        },
      });
      // Keep the student's login in step with the corrected record.
      if (student.user) {
        await tx.user.update({
          where: { id: student.user.id },
          data: {
            ...(email !== undefined ? { email } : {}),
            ...(fullName !== undefined ? { name: fullName } : {}),
          },
        });
      }
      return next;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("A student or login account with this email already exists", 409);
    }
    throw error;
  }

  await logAudit(
    auth.user,
    "STUDENT_UPDATED",
    "Student",
    id,
    `Student ${updated.studentId} (${updated.fullName}) record updated: ${changes.join("; ")}`,
  );
  return NextResponse.json({ student: updated });
}
