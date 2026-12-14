import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, requireStaff } from "@/lib/api";
import { toCsv, csvResponse } from "@/lib/csv";

/** Per-student fee statement with a running balance. */
export async function GET(_request: Request, ctx: RouteContext<"/api/exports/students/[id]/statement">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const student = await db.student.findUnique({
    where: { id },
    include: { feeCharges: true, payments: true },
  });
  if (!student) return errorResponse("Student not found", 404);

  type Line = { date: Date; description: string; reference: string; amount: Prisma.Decimal };
  const lines: Line[] = [
    ...student.feeCharges.map((c) => ({
      date: c.createdAt,
      description: c.description,
      reference: "",
      amount: c.amount,
    })),
    ...student.payments.map((p) => ({
      date: p.paidAt,
      description: "Payment",
      reference: p.reference,
      amount: p.amount.negated(),
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  let running = new Prisma.Decimal(0);
  const rows = lines.map((line) => {
    running = running.plus(line.amount);
    return [
      line.date.toISOString().slice(0, 10),
      line.description,
      line.reference,
      line.amount.toFixed(2),
      running.toFixed(2),
    ];
  });

  const csv = toCsv(
    ["Date", "Description", "Reference", "Amount (GBP)", "Running balance (GBP)"],
    rows,
  );
  return csvResponse(`statement-${student.studentId}.csv`, csv);
}
