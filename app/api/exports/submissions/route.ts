import { db } from "@/lib/db";
import { requireStaff } from "@/lib/api";
import { toCsv, csvResponse } from "@/lib/csv";
import { classify } from "@/lib/classify";

export async function GET() {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const submissions = await db.submission.findMany({
    include: {
      assessment: true,
      student: true,
      versions: { orderBy: { submittedAt: "desc" } },
      grade: true,
    },
    orderBy: { firstSubmittedAt: "asc" },
  });
  const csv = toCsv(
    ["Module", "Assessment", "Student ID", "Student", "Current file", "Submitted", "Late", "Versions", "Grade", "Classification", "Published"],
    submissions.map((s) => {
      const latest = s.versions[0];
      return [
        s.assessment.module,
        s.assessment.title,
        s.student.studentId,
        s.student.fullName,
        latest?.fileName ?? "",
        latest ? latest.submittedAt.toISOString() : "",
        latest ? (latest.isLate ? "Yes" : "No") : "",
        s.versions.length,
        s.grade ? s.grade.score : "",
        s.grade ? classify(s.grade.score) : "",
        s.grade ? (s.grade.published ? "Yes" : "No") : "",
      ];
    }),
  );
  return csvResponse("submissions.csv", csv);
}
