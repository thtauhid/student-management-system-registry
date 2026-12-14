import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { balanceInfoFor } from "@/lib/queries";

const bulkPaymentSchema = z.object({
  programmeId: z.string().min(1),
  academicYear: z.number().int().min(2000).max(2100),
  audience: z.enum(["enrolled", "enrolled_deferred"]),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Amount must be a positive amount"),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD").refine(isValidCalendarDate, "Payment date is not a real calendar date").optional(),
  method: z.string().trim().max(40).optional(),
  referenceBase: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, "Reference base may only contain letters, numbers and hyphens"),
});

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, bulkPaymentSchema);
  if ("response" in parsed) return parsed.response;
  const { programmeId, academicYear, audience, amount, paidAt, method, referenceBase } = parsed.data;

  if (new Prisma.Decimal(amount).lessThanOrEqualTo(0)) {
    return errorResponse("Amount must be greater than zero", 400);
  }

  const programme = await db.programme.findUnique({ where: { id: programmeId } });
  if (!programme) return errorResponse("Programme not found", 404);

  const enrolmentStatus =
    audience === "enrolled" ? (["Enrolled"] as const) : (["Enrolled", "Deferred"] as const);

  const students = await db.student.findMany({
    where: {
      programmeId,
      academicYear,
      enrolmentStatus: { in: [...enrolmentStatus] },
    },
    include: {
      feeCharges: { select: { amount: true, dueDate: true } },
      payments: { select: { amount: true } },
    },
    orderBy: { studentId: "asc" },
  });

  const total = students.length;

  // Deterministic per-student references: a repeat run regenerates the same
  // references and therefore safely skips students already paid this way.
  const references = students.map((student) => `${referenceBase}-${student.studentId}`);
  const existingPayments =
    references.length > 0
      ? await db.payment.findMany({
          where: { reference: { in: references } },
          select: { reference: true },
        })
      : [];
  const existingReferences = new Set(existingPayments.map((payment) => payment.reference));

  let recorded = 0;
  let skippedDuplicateReference = 0;
  let skippedNoBalance = 0;

  for (const student of students) {
    const reference = `${referenceBase}-${student.studentId}`;

    if (existingReferences.has(reference)) {
      skippedDuplicateReference += 1;
      continue;
    }

    const balance = balanceInfoFor(student).balance;
    if (balance.lessThanOrEqualTo(0)) {
      skippedNoBalance += 1;
      continue;
    }

    try {
      await db.payment.create({
        data: {
          studentId: student.id,
          amount,
          paidAt: paidAt ? new Date(paidAt) : new Date(),
          reference,
          method: method || null,
          recordedByUserId: auth.user.id,
        },
      });
      recorded += 1;
    } catch (error) {
      // Unique reference: a concurrent/repeat run already recorded this one.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        skippedDuplicateReference += 1;
        continue;
      }
      throw error;
    }
  }

  const skipped = skippedDuplicateReference + skippedNoBalance;

  await logAudit(
    auth.user,
    "PAYMENT_BULK_RECORDED",
    "Programme",
    programmeId,
    `Bulk payments of £${amount} recorded for ${recorded} students in ${programme.name} (${programme.code}) for ${academicYear} — ${skipped} skipped (${skippedDuplicateReference} duplicate reference, ${skippedNoBalance} no outstanding balance), reference base ${referenceBase}`,
    {
      programmeId,
      programmeName: programme.name,
      academicYear,
      audience,
      amount,
      paidAt: paidAt ?? null,
      method: method || null,
      referenceBase,
      recorded,
      skipped,
      skippedDuplicateReference,
      skippedNoBalance,
      total,
    },
  );

  return NextResponse.json({ recorded, skipped, total }, { status: 201 });
}
