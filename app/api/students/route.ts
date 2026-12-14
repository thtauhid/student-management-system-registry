import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma, type EnrolmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { balanceInfoFor, listStudents } from "@/lib/queries";

const STATUSES = ["Enrolled", "Deferred", "Withdrawn", "Completed"] as const;

const createStudentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD").refine(isValidCalendarDate, "Date of birth is not a real calendar date"),
    programmeId: z.string().min(1),
    academicYear: z.number().int().min(2000).max(2100),
    enrolmentStatus: z.enum(STATUSES).default("Enrolled"),
    createLogin: z.boolean().optional().default(false),
    initialPassword: z.string().min(8).optional(),
  })
  .refine((v) => !v.createLogin || (v.initialPassword !== undefined && v.initialPassword.length >= 8), {
    message: "An initial password of at least 8 characters is required when creating a login",
    path: ["initialPassword"],
  });

function serializeStudent<T extends { feeCharges: { amount: Prisma.Decimal; dueDate: Date }[]; payments: { amount: Prisma.Decimal }[] }>(student: T) {
  const info = balanceInfoFor(student);
  return {
    ...student,
    feeCharges: undefined,
    payments: undefined,
    balance: info.balance.toString(),
    charged: info.charged.toString(),
    paid: info.paid.toString(),
    overdue: info.overdue,
    earliestDueDate: info.earliestDueDate,
  };
}

export async function GET(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const status = STATUSES.includes(statusParam as EnrolmentStatus) ? (statusParam as EnrolmentStatus) : undefined;
  const students = await listStudents({
    search: searchParams.get("search") ?? undefined,
    programmeId: searchParams.get("programmeId") ?? undefined,
    status,
  });
  return NextResponse.json({ students: students.map(serializeStudent) });
}

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, createStudentSchema);
  if ("response" in parsed) return parsed.response;
  const { fullName, email, dateOfBirth, programmeId, academicYear, enrolmentStatus, createLogin, initialPassword } = parsed.data;

  const programme = await db.programme.findUnique({ where: { id: programmeId } });
  if (!programme) return errorResponse("Programme not found", 400);

  const emailTaken = await db.student.findUnique({ where: { email } });
  if (emailTaken) return errorResponse("A student with this email already exists", 409);
  if (createLogin) {
    const userTaken = await db.user.findUnique({ where: { email } });
    if (userTaken) return errorResponse("A login account with this email already exists", 409);
  }

  const passwordHash = createLogin ? await hashPassword(initialPassword!) : null;

  let student;
  try {
    student = await db.$transaction(async (tx) => {
    // Atomic per-year counter → unique sequential Student IDs even under
    // concurrent enrolments (see PLAN.md §4).
    const counter = await tx.studentIdCounter.upsert({
      where: { year: academicYear },
      create: { year: academicYear, lastSequence: 1 },
      update: { lastSequence: { increment: 1 } },
    });
    const studentId = `SMS-${academicYear}-${String(counter.lastSequence).padStart(4, "0")}`;

    const created = await tx.student.create({
      data: {
        studentId,
        fullName,
        email,
        dateOfBirth: new Date(dateOfBirth),
        programmeId,
        academicYear,
        enrolmentStatus,
      },
    });

    await tx.studentStatusHistory.create({
      data: {
        studentId: created.id,
        fromStatus: null,
        toStatus: enrolmentStatus,
        reason: "Initial enrolment",
        changedByUserId: auth.user.id,
      },
    });

    if (createLogin && passwordHash) {
      await tx.user.create({
        data: {
          email,
          passwordHash,
          name: fullName,
          role: "STUDENT",
          studentId: created.id,
        },
      });
    }
      return created;
    });
  } catch (error) {
    // Unique race lost between the pre-checks and the insert → clean 409, not 500.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("A student or login account with this email already exists", 409);
    }
    throw error;
  }

  await logAudit(
    auth.user,
    "STUDENT_CREATED",
    "Student",
    student.id,
    `Student ${student.studentId} (${fullName}) created on ${programme.name}${createLogin ? " with a login account" : ""}`,
  );
  return NextResponse.json({ student }, { status: 201 });
}
