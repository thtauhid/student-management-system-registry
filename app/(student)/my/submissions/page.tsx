import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { currentTime } from "@/lib/time";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Classwork — My Space" };

export default async function ClassworkListPage() {
  const session = await getSession();
  if (!session?.studentId) notFound();
  const studentId = session.studentId;

  const assessments = await db.assessment.findMany({
    include: {
      submissions: {
        where: { studentId },
        include: { versions: { orderBy: { submittedAt: "desc" } } },
      },
    },
    orderBy: { deadline: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Classwork</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Coursework set by your lecturers. Open an assignment to add your work and turn it in — late work is accepted and marked late.
        </p>
      </div>

      {assessments.length === 0 ? (
        <p className="rounded-lg border bg-card p-8 text-center text-muted-foreground">No coursework has been set yet.</p>
      ) : (
        <nav className="space-y-2.5" aria-label="Your assignments">
          {assessments.map((a) => {
            const sub = a.submissions[0];
            const latest = sub?.versions[0];
            const passed = a.deadline.getTime() < currentTime().getTime();
            return (
              <Link
                key={a.id}
                href={`/my/submissions/${a.id}`}
                className="flex items-center gap-3.5 rounded-xl border bg-card px-4 py-3.5 shadow-sm transition-colors hover:border-primary"
              >
                <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{a.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {a.module} · {passed ? `Deadline was ${formatDateTime(a.deadline)}` : `Due ${formatDateTime(a.deadline)}`}
                  </span>
                </span>
                {latest ? (
                  latest.isLate ? (
                    <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Turned in late</Badge>
                  ) : (
                    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Turned in</Badge>
                  )
                ) : (
                  <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Not turned in</Badge>
                )}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
