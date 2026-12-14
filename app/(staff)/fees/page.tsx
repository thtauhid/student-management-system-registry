import type { Metadata } from "next";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { listStudents, balanceInfoFor } from "@/lib/queries";
import { formatMoney, formatDate } from "@/lib/format";
import { AssignFeeForm, RecordPaymentForm } from "@/components/fee-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";

export const metadata: Metadata = { title: "Fees & Payments — Registry" };

export default async function FeesPage() {
  const students = await listStudents();
  const rows = students.map((student) => ({ student, info: balanceInfoFor(student) }));
  const totals = rows.reduce(
    (acc, { info }) => ({
      charged: acc.charged.plus(info.charged),
      paid: acc.paid.plus(info.paid),
      outstanding: info.balance.greaterThan(0) ? acc.outstanding.plus(info.balance) : acc.outstanding,
      overdue: info.overdue ? acc.overdue.plus(info.balance) : acc.overdue,
    }),
    {
      charged: new Prisma.Decimal(0),
      paid: new Prisma.Decimal(0),
      outstanding: new Prisma.Decimal(0),
      overdue: new Prisma.Decimal(0),
    },
  );
  const { charged: totalCharged, paid: totalPaid, outstanding: totalOutstanding, overdue: totalOverdue } = totals;

  const studentOptions = students.map((s) => ({ id: s.id, studentId: s.studentId, fullName: s.fullName }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fees &amp; Payments</h1>
          <p className="mt-1 text-sm text-muted-foreground">Outstanding balances across all students, updated in real time.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/api/exports/payments">Export payments CSV</Link>
          </Button>
          <Button asChild>
            <Link href="#record-payment">Record payment</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardDescription>Total charged</CardDescription><CardTitle className="text-2xl">{formatMoney(totalCharged)}</CardTitle></CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription>Total paid</CardDescription><CardTitle className="text-2xl">{formatMoney(totalPaid)}</CardTitle></CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding</CardDescription>
            <CardTitle className="text-2xl text-red-700">{formatMoney(totalOutstanding)}</CardTitle>
            <CardDescription>{formatMoney(totalOverdue)} of it is overdue</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Student fee ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student ID</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead className="text-right">Charged</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ student, info }) => (
                <TableRow key={student.id}>
                  <TableCell className="font-mono font-semibold">{student.studentId}</TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/students/${student.id}`} className="hover:underline">{student.fullName}</Link>
                  </TableCell>
                  <TableCell>{student.programme.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(info.charged)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(info.paid)}</TableCell>
                  <TableCell className={`text-right tabular-nums ${info.overdue ? "font-semibold text-red-700" : ""}`}>{formatMoney(info.balance)}</TableCell>
                  <TableCell>
                    {info.overdue ? (
                      <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Overdue {info.daysOverdue}d</Badge>
                    ) : info.balance.lessThan(0) ? (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Credit</Badge>
                    ) : info.balance.equals(0) ? (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Paid in full</Badge>
                    ) : (
                      <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                        Outstanding{info.earliestDueDate ? ` · due ${formatDate(info.earliestDueDate)}` : ""}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">Totals</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatMoney(totalCharged)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatMoney(totalPaid)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatMoney(totalOutstanding)}</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card id="assign-fee">
          <CardHeader>
            <CardTitle>Assign a fee</CardTitle>
            <CardDescription>Defaults to the student&apos;s programme fee. Assigning the same fee twice is rejected.</CardDescription>
          </CardHeader>
          <CardContent>
            <AssignFeeForm students={studentOptions} />
          </CardContent>
        </Card>
        <Card id="record-payment">
          <CardHeader>
            <CardTitle>Record a payment</CardTitle>
            <CardDescription>Reference numbers must be unique.</CardDescription>
          </CardHeader>
          <CardContent>
            <RecordPaymentForm students={studentOptions} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
