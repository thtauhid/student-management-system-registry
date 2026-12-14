import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { classify } from "@/lib/classify";
import { PrintButton } from "@/components/print-button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "My Marksheet" };

function classificationBadge(score: number) {
  const label = classify(score);
  const styles: Record<string, string> = {
    Distinction: "border-emerald-300 bg-emerald-100 font-semibold text-emerald-800",
    Merit: "border-violet-200 bg-violet-50 text-violet-700",
    Pass: "border-blue-200 bg-blue-50 text-blue-700",
    "Not passed": "border-red-200 bg-red-50 text-red-700",
  };
  return <Badge variant="outline" className={styles[label]}>{label}</Badge>;
}

export default async function MarksheetPage() {
  const session = await getSession();
  if (!session?.studentId) notFound();
  const studentId = session.studentId;

  const assessments = await db.assessment.findMany({
    include: {
      submissions: {
        where: { studentId },
        include: { versions: { orderBy: { submittedAt: "desc" } }, grade: true },
      },
    },
    orderBy: { deadline: "asc" },
  });

  const hasUnpublishedGrade = assessments.some((a) => {
    const g = a.submissions[0]?.grade;
    return g && !g.published;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My marksheet</h1>
          <p className="mt-1 text-sm text-muted-foreground">Grades appear here only after Registry staff publish them.</p>
        </div>
        <PrintButton />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your results</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Classification</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assessments.map((a) => {
                const sub = a.submissions[0];
                const latest = sub?.versions[0];
                const grade = sub?.grade;
                const publishedGrade = grade?.published ? grade : null;
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <span className="font-medium">{a.title}</span>
                      <span className="block text-xs text-muted-foreground">{a.module}</span>
                    </TableCell>
                    <TableCell>
                      {!sub || !latest ? (
                        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Not submitted</Badge>
                      ) : latest.isLate ? (
                        <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Late</Badge>
                      ) : (
                        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">On time</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {publishedGrade ? (
                        <span className="text-base font-bold tabular-nums">{publishedGrade.score}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {publishedGrade ? classificationBadge(publishedGrade.score) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {!sub ? (
                        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">No submission yet</Badge>
                      ) : publishedGrade ? (
                        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Published</Badge>
                      ) : (
                        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Not yet published</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {assessments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No assessments have been set yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <p className="mt-4 text-xs text-muted-foreground">
            Distinction 70 or above · Merit 60 or above · Pass 40 or above · Below 40: Not passed.
          </p>
        </CardContent>
      </Card>

      {hasUnpublishedGrade && (
        <Alert>
          <AlertTitle>Why is a grade missing?</AlertTitle>
          <AlertDescription>
            Staff may still be marking, or the result is being withheld. It will appear here with its classification as soon
            as it is published — there is nothing you need to do.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
