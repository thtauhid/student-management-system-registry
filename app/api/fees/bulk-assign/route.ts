import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidCalendarDate } from "@/lib/dates";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const bulkAssignFeeSchema = z.object({
  programmeId: z.string().min(1),
  academicYear: z.number().int().min(2000).max(2100),
  audience: z.enum(["enrolled", "enrolled_deferred"]),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Amount must be a positive amount"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD").refine(isValidCalendarDate, "Due date is not a real calendar date"),
  description: z.string().trim().max(160).optional(),
});

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, bulkAssignFeeSchema);
  if ("response" in parsed) return parsed.response;
  const { programmeId, academicYear, audience, amount, dueDate, description } = parsed.data;

  if (new Prisma.Decimal(amount).lessThanOrEqualTo(0)) {
    return errorResponse("Amount must be greater than zero", 400);
  }

  const programme = await db.programme.findUnique({ where: { id: programmeId } });
  if (!programme) return errorResponse("Programme not found", 404);

  const finalDescription =
    description?.trim() ? description.trim() : `${programme.name} ${academicYear} tuition`;

  const enrolmentStatus =
    audience === "enrolled" ? (["Enrolled"] as const) : (["Enrolled", "Deferred"] as const);

  const students = await db.student.findMany({
    where: {
      programmeId,
      academicYear,
      enrolmentStatus: { in: [...enrolmentStatus] },
    },
    select: { id: true },
    orderBy: { studentId: "asc" },
  });

  const total = students.length;
  const studentIds = students.map((student) => student.id);

  // Query existing charges first and filter in code, so the counts are exact
  // and createMany is not the only guard against duplicate charges.
  const existingCharges =
    studentIds.length > 0
      ? await db.feeCharge.findMany({
          where: {
            studentId: { in: studentIds },
            academicYear,
            description: finalDescription,
          },
          select: { studentId: true },
        })
      : [];
  const existingStudentIds = new Set(existingCharges.map((charge) => charge.studentId));

  const toCreate = students.filter((student) => !existingStudentIds.has(student.id));

  let assigned = 0;
  if (toCreate.length > 0) {
    const result = await db.feeCharge.createMany({
      data: toCreate.map((student) => ({
        studentId: student.id,
        programmeId,
        academicYear,
        amount,
        dueDate: new Date(dueDate),
        description: finalDescription,
      })),
      // Safety net for a concurrent assign racing the query above; the
      // pre-filter remains the primary skip logic.
      skipDuplicates: true,
    });
    assigned = result.count;
  }

  const skipped = total - assigned;

  await logAudit(
    auth.user,
    "FEE_BULK_ASSIGNED",
    "Programme",
    programmeId,
    `Bulk fee of £${amount} assigned to ${assigned} students in ${programme.name} (${programme.code}) for ${academicYear} — ${skipped} skipped (already had this fee), due ${dueDate}: ${finalDescription}`,
    {
      programmeId,
      programmeName: programme.name,
      academicYear,
      audience,
      amount,
      dueDate,
      description: finalDescription,
      assigned,
      skipped,
      total,
    },
  );

  return NextResponse.json({ assigned, skipped, total }, { status: 201 });
}
