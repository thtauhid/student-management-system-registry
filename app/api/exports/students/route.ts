import { requireStaff } from "@/lib/api";
import { listStudents, balanceInfoFor } from "@/lib/queries";
import { toCsv, csvResponse } from "@/lib/csv";

export async function GET() {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const students = await listStudents();
  const csv = toCsv(
    ["Student ID", "Full name", "Email", "Programme code", "Programme", "Academic year", "Enrolment status", "Charged (GBP)", "Paid (GBP)", "Outstanding (GBP)", "Overdue", "Earliest due date"],
    students.map((s) => {
      const info = balanceInfoFor(s);
      return [
        s.studentId, s.fullName, s.email, s.programme.code, s.programme.name,
        s.academicYear, s.enrolmentStatus,
        info.charged.toFixed(2), info.paid.toFixed(2), info.balance.toFixed(2),
        info.overdue ? "Yes" : "No",
        info.earliestDueDate ? info.earliestDueDate.toISOString().slice(0, 10) : "",
      ];
    }),
  );
  return csvResponse("students.csv", csv);
}
