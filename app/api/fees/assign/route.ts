import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const assignFeeSchema = z.object({
  studentId: z.string().min(1),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Amount must be a positive amount"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD").refine(isValidCalendarDate, "Due date is not a real calendar date"),
  description: z.string().trim().min(3).max(160).optional(),
});

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, assignFeeSchema);
  if ("response" in parsed) return parsed.response;
  const { studentId, amount, dueDate, description } = parsed.data;

  if (new Prisma.Decimal(amount).lessThanOrEqualTo(0)) {
    return errorResponse("Amount must be greater than zero", 400);
  }

  const student = await db.student.findUnique({ where: { id: studentId }, include: { programme: true } });
  if (!student) return errorResponse("Student not found", 404);

  const finalDescription = description ?? `${student.programme.name} ${student.academicYear} tuition`;

  try {
    const feeCharge = await db.feeCharge.create({
      data: {
        studentId,
        programmeId: student.programmeId,
        academicYear: student.academicYear,
        amount,
        dueDate: new Date(dueDate),
        description: finalDescription,
      },
    });
    await logAudit(
      auth.user,
      "FEE_ASSIGNED",
      "FeeCharge",
      feeCharge.id,
      `Fee of £${amount} assigned to ${student.fullName} (${student.studentId}) — ${finalDescription}, due ${dueDate}`,
    );
    return NextResponse.json({ feeCharge }, { status: 201 });
  } catch (error) {
    // Unique (student, year, description): a double-submitted assign cannot double-charge.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("This fee has already been assigned to the student for this year", 409);
    }
    throw error;
  }
}
