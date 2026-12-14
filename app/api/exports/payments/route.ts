import { db } from "@/lib/db";
import { requireStaff } from "@/lib/api";
import { toCsv, csvResponse } from "@/lib/csv";

export async function GET() {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const payments = await db.payment.findMany({
    include: { student: { include: { programme: true } } },
    orderBy: { paidAt: "asc" },
  });
  const csv = toCsv(
    ["Date", "Student ID", "Student", "Programme", "Amount (GBP)", "Reference", "Method"],
    payments.map((p) => [
      p.paidAt.toISOString().slice(0, 10),
      p.student.studentId,
      p.student.fullName,
      p.student.programme.name,
      p.amount.toFixed(2),
      p.reference,
      p.method ?? "",
    ]),
  );
  return csvResponse("payments.csv", csv);
}
