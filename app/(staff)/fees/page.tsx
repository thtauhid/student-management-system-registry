import type { Metadata } from "next";
import Link from "next/link";
import { Prisma, type EnrolmentStatus } from "@prisma/client";
import { listStudents, listProgrammes, balanceInfoFor, type BalanceInfo } from "@/lib/queries";
import { formatMoney, formatDate } from "@/lib/format";
import { AssignFeeForm, RecordPaymentForm } from "@/components/fee-forms";
import { BulkAssignFeeForm, BulkPaymentForm } from "@/components/bulk-fee-forms";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";

export const metadata: Metadata = { title: "Fees & Payments — Registry" };

const STATUSES: EnrolmentStatus[] = ["Enrolled", "Deferred", "Withdrawn", "Completed"];

const BALANCE_OPTIONS = [
  { value: "all", label: "All balances" },
  { value: "overdue", label: "Overdue" },
  { value: "outstanding", label: "Outstanding" },
  { value: "paid", label: "Paid" },
  { value: "credit", label: "Credit" },
] as const;

type BalanceCategory = (typeof BALANCE_OPTIONS)[number]["value"];

function matchesBalanceCategory(info: BalanceInfo, category: BalanceCategory): boolean {
  if (category === "all") return true;
  if (info.overdue) return category === "overdue";
  if (info.balance.greaterThan(0)) return category === "outstanding";
  if (info.balance.equals(0)) return category === "paid";
  if (info.balance.lessThan(0)) return category === "credit";
  return false;
}

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; programme?: string; enrolment?: string; balance?: string }>;
}) {
  const params = await searchParams;
  const enrolmentStatus = STATUSES.includes(params.enrolment as EnrolmentStatus)
    ? (params.enrolment as EnrolmentStatus)
    : undefined;
  const balanceCategory: BalanceCategory = BALANCE_OPTIONS.some((option) => option.value === params.balance)
    ? (params.balance as BalanceCategory)
    : "all";
  const hasActiveFilters = Boolean(
    params.q || params.programme || enrolmentStatus || (params.balance && params.balance !== "all"),
  );

  const [students, allStudents, programmes] = await Promise.all([
    listStudents({ search: params.q, programmeId: params.programme, status: enrolmentStatus }),
    listStudents(),
    listProgrammes(),
  ]);

  const allRows = students.map((student) => ({ student, info: balanceInfoFor(student) }));
  const rows =
    balanceCategory === "all"
      ? allRows
      : allRows.filter(({ info }) => matchesBalanceCategory(info, balanceCategory));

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

  const studentOptions = allStudents.map((s) => ({
    id: s.id,
    studentId: s.studentId,
    fullName: s.fullName,
    defaultFee: s.programme.defaultFee.toString(),
  }));
  const bulkProgrammes = programmes.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    defaultFee: p.defaultFee.toString(),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fees &amp; Payments</h1>
          <p className="mt-1 text-sm text-muted-foreground">Outstanding balances across all students, updated in real time.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href="/api/exports/payments">Export payments CSV</a>
          </Button>
          <Button asChild>
            <Link href="#record-payment">Record payment</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total charged</CardDescription>
            <CardTitle className="text-2xl">{formatMoney(totalCharged)}</CardTitle>
            <CardDescription>for the filtered students</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total paid</CardDescription>
            <CardTitle className="text-2xl">{formatMoney(totalPaid)}</CardTitle>
            <CardDescription>for the filtered students</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding</CardDescription>
            <CardTitle className="text-2xl text-red-700">{formatMoney(totalOutstanding)}</CardTitle>
            <CardDescription>{formatMoney(totalOverdue)} of it is overdue — for the filtered students</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Student fee ledger</CardTitle>
          <CardDescription>
            {rows.length} students{hasActiveFilters ? " matching these filters" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form method="get" action="/fees" className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="q">Search</Label>
              <Input id="q" name="q" placeholder="Name, Student ID, or email…" defaultValue={params.q ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="programme">Programme</Label>
              <select
                id="programme"
                name="programme"
                defaultValue={params.programme ?? ""}
                className="h-9 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All programmes</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enrolment">Enrolment status</Label>
              <select
                id="enrolment"
                name="enrolment"
                defaultValue={params.enrolment ?? ""}
                className="h-9 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="balance">Balance</Label>
              <select
                id="balance"
                name="balance"
                defaultValue={balanceCategory}
                className="h-9 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {BALANCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="outline">Filter</Button>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" asChild>
                <Link href="/fees">Clear</Link>
              </Button>
            )}
          </form>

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
                    <span className="mt-1 block">
                      <StatusBadge status={student.enrolmentStatus} className="px-1.5 text-[11px]" />
                    </span>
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
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No students match these filters.{" "}
                    <Link href="/fees" className="font-medium underline underline-offset-4 hover:no-underline">
                      Clear filters
                    </Link>
                  </TableCell>
                </TableRow>
              )}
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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assign fees in bulk (whole cohort)</CardTitle>
            <CardDescription>Applies to all students in the selected programme.</CardDescription>
          </CardHeader>
          <CardContent>
            <BulkAssignFeeForm programmes={bulkProgrammes} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Record payments in bulk (whole cohort)</CardTitle>
            <CardDescription>Applies to all students in the selected programme.</CardDescription>
          </CardHeader>
          <CardContent>
            <BulkPaymentForm programmes={bulkProgrammes} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
