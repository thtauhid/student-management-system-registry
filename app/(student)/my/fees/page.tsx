import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getStudentDetail, balanceInfoFor } from "@/lib/queries";
import { formatMoney, formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";

export const metadata: Metadata = { title: "My Fees" };

export default async function MyFeesPage() {
  const session = await getSession();
  if (!session?.studentId) notFound();

  const student = await getStudentDetail(session.studentId);
  if (!student) notFound();

  const info = balanceInfoFor(student);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My fees</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          What you owe and what the Registry has recorded as paid. Payments are recorded by Registry staff — if you have
          paid and it is missing here, contact the Registry with your payment reference.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding balance</CardDescription>
            <CardTitle className={`text-2xl ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</CardTitle>
            <CardDescription>
              {info.overdue
                ? `Overdue by ${info.daysOverdue} days`
                : info.balance.greaterThan(0)
                  ? `Due ${info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}`
                  : "Nothing outstanding"}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total charged</CardDescription>
            <CardTitle className="text-2xl">{formatMoney(info.charged)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total paid</CardDescription>
            <CardTitle className="text-2xl">{formatMoney(info.paid)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {info.overdue && (
        <Alert variant="destructive">
          <AlertTitle>Your balance is overdue</AlertTitle>
          <AlertDescription>
            {formatMoney(info.balance)} was due {info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}. Please
            contact the Registry to arrange payment as soon as possible.
          </AlertDescription>
        </Alert>
      )}
      {!info.overdue && info.balance.greaterThan(0) && (
        <Alert>
          <AlertTitle>Nothing is overdue</AlertTitle>
          <AlertDescription>
            A balance only becomes overdue after its due date passes. Yours is due{" "}
            {info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"}.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Charges and payments</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {student.feeCharges.map((charge) => (
                <TableRow key={charge.id}>
                  <TableCell>
                    {charge.description}{" "}
                    {info.overdue && charge.id === student.feeCharges[0]?.id && (
                      <Badge variant="outline" className="ml-1 border-red-200 bg-red-50 text-red-700">Overdue</Badge>
                    )}
                  </TableCell>
                  <TableCell>Due {formatDate(charge.dueDate)}</TableCell>
                  <TableCell className="text-muted-foreground">—</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(charge.amount)}</TableCell>
                </TableRow>
              ))}
              {student.payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>Payment{ payment.method ? ` · ${payment.method}` : ""}</TableCell>
                  <TableCell>{formatDate(payment.paidAt)}</TableCell>
                  <TableCell className="font-mono">{payment.reference}</TableCell>
                  <TableCell className="text-right tabular-nums text-emerald-700">−{formatMoney(payment.amount)}</TableCell>
                </TableRow>
              ))}
              {student.feeCharges.length === 0 && student.payments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No fees or payments recorded yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">Outstanding balance</TableCell>
                <TableCell className={`text-right font-bold tabular-nums ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
