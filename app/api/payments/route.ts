import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const createPaymentSchema = z.object({
  studentId: z.string().min(1),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Amount must be a positive amount"),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidCalendarDate, "Payment date is not a real calendar date").optional(),
  reference: z.string().trim().min(1).max(60),
  method: z.string().trim().max(40).optional(),
  feeChargeId: z.string().optional(),
});

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, createPaymentSchema);
  if ("response" in parsed) return parsed.response;
  const { studentId, amount, paidAt, reference, method, feeChargeId } = parsed.data;

  if (new Prisma.Decimal(amount).lessThanOrEqualTo(0)) {
    return errorResponse("Amount must be greater than zero", 400);
  }

  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student) return errorResponse("Student not found", 404);

  const duplicate = await db.payment.findUnique({ where: { reference } });
  if (duplicate) return errorResponse(`Payment reference ${reference} has already been recorded`, 409);

  try {
    const payment = await db.payment.create({
      data: {
        studentId,
        amount,
        paidAt: paidAt ? new Date(paidAt) : new Date(),
        reference,
        method: method || null,
        feeChargeId: feeChargeId || null,
        recordedByUserId: auth.user.id,
      },
    });
    await logAudit(
      auth.user,
      "PAYMENT_RECORDED",
      "Payment",
      payment.id,
      `Payment of £${amount} recorded for ${student.fullName} (${student.studentId}), reference ${reference}`,
    );
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse(`Payment reference ${reference} has already been recorded`, 409);
    }
    throw error;
  }
}
