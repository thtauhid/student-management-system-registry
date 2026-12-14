import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Prisma, type EnrolmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { balanceInfoFor } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { EditProgrammeForm } from "@/components/programme-form";
import { ActionDialog } from "@/components/action-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Programme Detail — Registry" };

const STATUSES: EnrolmentStatus[] = ["Enrolled", "Deferred", "Withdrawn", "Completed"];

const studentWithBalanceInclude = {
  feeCharges: { select: { amount: true, dueDate: true } },
  payments: { select: { amount: true } },
} satisfies Prisma.StudentInclude;

export default async function ProgrammeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; year?: string; academicYear?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  const programme = await db.programme.findUnique({ where: { id } });
  if (!programme) notFound();

  const status = STATUSES.includes(sp.status as EnrolmentStatus)
    ? (sp.status as EnrolmentStatus)
    : undefined;
  const yearRaw = sp.year ?? sp.academicYear;
  const parsedYear = yearRaw && yearRaw !== "all" ? Number(yearRaw) : NaN;
  const academicYear = Number.isInteger(parsedYear) ? parsedYear : undefined;
  const filtersActive = status !== undefined || academicYear !== undefined;

  const where: Prisma.StudentWhereInput = { programmeId: programme.id };
  if (status) where.enrolmentStatus = status;
  if (academicYear !== undefined) where.academicYear = academicYear;

  // Stats and filter options describe the whole programme, so query every
  // student unfiltered alongside the filtered list shown in the table.
  const [allStudents, students] = await Promise.all([
    db.student.findMany({
      where: { programmeId: programme.id },
      include: studentWithBalanceInclude,
      orderBy: { studentId: "asc" },
    }),
    db.student.findMany({
      where,
      include: studentWithBalanceInclude,
      orderBy: { studentId: "asc" },
    }),
  ]);

  let totalOutstanding = new Prisma.Decimal(0);
  for (const student of allStudents) {
    const balance = balanceInfoFor(student).balance;
    if (balance.greaterThan(0)) totalOutstanding = totalOutstanding.plus(balance);
  }

  const academicYears = [...new Set(allStudents.map((s) => s.academicYear))].sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-3">
          <Link href="/programmes" className="text-sm text-muted-foreground hover:underline">
            ← All programmes
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{programme.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {programme.code} · Default fee {formatMoney(programme.defaultFee)} ·{" "}
              {programme.durationYears ? `${programme.durationYears} ${programme.durationYears === 1 ? "year" : "years"}` : "—"}
            </p>
          </div>
        </div>
        <ActionDialog
          title="Programme details"
          description="Correct the code, name, default fee or duration. Changing the default fee only affects fees assigned afterwards."
          triggerLabel="Edit programme details"
          triggerVariant="outline"
        >
          <EditProgrammeForm
            programme={{
              id: programme.id,
              code: programme.code,
              name: programme.name,
              defaultFee: programme.defaultFee.toString(),
              durationYears: programme.durationYears,
            }}
          />
        </ActionDialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Total students</CardDescription>
            <CardTitle className="text-3xl">{allStudents.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Students on this programme.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Total outstanding balance</CardDescription>
            <CardTitle className={`text-3xl ${totalOutstanding.greaterThan(0) ? "text-red-700" : ""}`}>
              {formatMoney(totalOutstanding)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Sum of positive student balances.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Academic years present</CardDescription>
            <CardTitle className="text-3xl">{academicYears.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {academicYears.length > 0 ? academicYears.join(", ") : "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By enrolment status</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {STATUSES.map((s) => (
                <li key={s} className="flex items-center justify-between gap-3">
                  <StatusBadge status={s} />
                  <span className="font-semibold tabular-nums">
                    {allStudents.filter((student) => student.enrolmentStatus === s).length}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {students.length} {students.length === 1 ? "student" : "students"}
          </CardTitle>
          <CardDescription>Students enrolled on {programme.name}. Select a student to view their record.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form method="get" action={`/programmes/${programme.id}`} className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="status">Enrolment status</Label>
              <select
                id="status"
                name="status"
                defaultValue={status ?? "all"}
                className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year">Academic year</Label>
              <select
                id="year"
                name="year"
                defaultValue={academicYear?.toString() ?? "all"}
                className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="all">All years</option>
                {academicYears.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="outline">Filter</Button>
            {filtersActive && (
              <Button type="button" variant="ghost" asChild>
                <Link href={`/programmes/${programme.id}`}>Clear</Link>
              </Button>
            )}
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Academic year</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Outstanding balance</TableHead>
                <TableHead className="text-right">View</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => {
                const info = balanceInfoFor(student);
                return (
                  <TableRow key={student.id}>
                    <TableCell className="font-mono font-semibold">{student.studentId}</TableCell>
                    <TableCell>
                      <Link href={`/students/${student.id}`} className="font-medium hover:underline">
                        {student.fullName}
                      </Link>
                    </TableCell>
                    <TableCell>{student.email}</TableCell>
                    <TableCell className="tabular-nums">{student.academicYear}</TableCell>
                    <TableCell><StatusBadge status={student.enrolmentStatus} /></TableCell>
                    <TableCell className="text-right">
                      <span className={info.overdue ? "font-semibold text-red-700" : "tabular-nums"}>
                        {formatMoney(info.balance)}
                      </span>
                      {info.overdue && (
                        <Badge variant="outline" className="ml-2 border-red-200 bg-red-50 text-red-700">Overdue</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/students/${student.id}`}>View</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {allStudents.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No students on this programme yet.
                  </TableCell>
                </TableRow>
              )}
              {allStudents.length > 0 && students.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No students match these filters.{" "}
                    <Link href={`/programmes/${programme.id}`} className="font-medium underline underline-offset-4">
                      Clear filters
                    </Link>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
