import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { getStudentDetail, balanceInfoFor, listProgrammes } from "@/lib/queries";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { classify } from "@/lib/classify";
import { StatusBadge } from "@/components/status-badge";
import { StatusChangeForm } from "@/components/status-change-form";
import { EditStudentForm } from "@/components/student-form";
import { LoginAdminForm } from "@/components/login-admin-form";
import { AssignFeeForm, RecordPaymentForm } from "@/components/fee-forms";
import { ActionDialog } from "@/components/action-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";

export const metadata: Metadata = { title: "Student Detail — Registry" };

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getStudentDetail(id);
  if (!student) notFound();

  const programmes = await listProgrammes();
  const info = balanceInfoFor(student);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{student.fullName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {student.studentId} · {student.programme.name} · Academic year {student.academicYear}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href={`/api/exports/students/${student.id}/statement`}>Export statement CSV</a>
          </Button>
          <ActionDialog
            title="Record payment"
            description="Reference numbers must be unique."
            triggerLabel="Record payment"
          >
            <RecordPaymentForm presetStudentId={student.id} />
          </ActionDialog>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {info.overdue && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Overdue balance — {formatMoney(info.balance)}</AlertTitle>
              <AlertDescription>
                Due {info.earliestDueDate ? formatDate(info.earliestDueDate) : "—"} · {info.daysOverdue} days overdue. Follow up with the student or agree a payment plan.
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-2.5 text-sm">
                <dt className="text-muted-foreground">Student ID</dt>
                <dd className="font-mono font-semibold">{student.studentId}</dd>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{student.email}</dd>
                <dt className="text-muted-foreground">Date of birth</dt>
                <dd className="font-medium">{formatDate(student.dateOfBirth)}</dd>
                <dt className="text-muted-foreground">Programme</dt>
                <dd className="font-medium">{student.programme.name} ({student.programme.code})</dd>
                <dt className="text-muted-foreground">Academic year</dt>
                <dd className="font-medium">{student.academicYear}</dd>
                <dt className="text-muted-foreground">Enrolment status</dt>
                <dd><StatusBadge status={student.enrolmentStatus} /></dd>
                <dt className="text-muted-foreground">Login account</dt>
                <dd className="font-medium">
                  {student.user ? <>Active — {student.user.email}</> : "None created yet"}
                </dd>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fees &amp; payments</CardTitle>
              <CardDescription>Charges assigned to this student and payments recorded against them.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {student.feeCharges.map((charge) => (
                    <TableRow key={charge.id}>
                      <TableCell>{charge.description}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(charge.amount)}</TableCell>
                      <TableCell>Due {formatDate(charge.dueDate)}</TableCell>
                      <TableCell>
                        {info.overdue && charge.id === student.feeCharges[0]?.id ? (
                          <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">Overdue</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {student.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>Payment {payment.reference}</TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-700">−{formatMoney(payment.amount)}</TableCell>
                      <TableCell>{formatDate(payment.paidAt)}</TableCell>
                      <TableCell><span className="text-muted-foreground">—</span></TableCell>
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
                    <TableCell className="font-semibold">Outstanding balance</TableCell>
                    <TableCell className={`text-right font-bold tabular-nums ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</TableCell>
                    <TableCell colSpan={2} />
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Submissions &amp; results</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assessment</TableHead>
                    <TableHead>Latest submission</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead className="text-right">View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {student.submissions.map((sub) => {
                    const latest = sub.versions[0];
                    return (
                      <TableRow key={sub.id}>
                        <TableCell className="font-medium">
                          <Link href={`/submissions/${sub.id}`} className="text-primary hover:underline">{sub.assessment.title}</Link>
                          <span className="block text-xs text-muted-foreground">{sub.assessment.module}</span>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {latest ? (
                            <>
                              {latest.fileName} · {formatDateTime(latest.submittedAt)}{" "}
                              {latest.isLate ? (
                                <Badge variant="outline" className="ml-1 border-red-200 bg-red-50 text-red-700">Late</Badge>
                              ) : (
                                <Badge variant="outline" className="ml-1 border-emerald-200 bg-emerald-50 text-emerald-700">On time</Badge>
                              )}
                            </>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {sub.grade ? (
                            <>
                              <span className="font-semibold tabular-nums">{sub.grade.score}</span>{" "}
                              <Badge variant="outline">{classify(sub.grade.score)}</Badge>{" "}
                              {sub.grade.published ? (
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Published</Badge>
                              ) : (
                                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Withheld</Badge>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">Not graded yet</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/submissions/${sub.id}`} aria-label={`View submission from ${student.fullName} for ${sub.assessment.title}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {student.submissions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No submissions yet.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status history</CardTitle>
              <CardDescription>Every enrolment status change, with the reason recorded by staff.</CardDescription>
            </CardHeader>
            <CardContent>
              {student.statusHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">No status changes recorded yet.</p>
              ) : (
                <ol className="relative ml-2 space-y-5 border-l pl-6">
                  {student.statusHistory.map((entry) => (
                    <li key={entry.id} className="relative">
                      <span className="absolute -left-[29px] top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" aria-hidden />
                      <p className="font-medium">
                        {entry.fromStatus ? `${entry.fromStatus} → ${entry.toStatus}` : `Initial status: ${entry.toStatus}`}
                      </p>
                      {entry.reason && <p className="text-sm text-muted-foreground">{entry.reason}</p>}
                      <p className="text-xs text-muted-foreground">{formatDateTime(entry.changedAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardDescription>Outstanding balance</CardDescription>
              <CardTitle className={`text-3xl ${info.overdue ? "text-red-700" : ""}`}>{formatMoney(info.balance)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">Charged {formatMoney(info.charged)} − Paid {formatMoney(info.paid)}</p>
              <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={info.charged.greaterThan(0) ? Math.round(info.paid.dividedBy(info.charged).times(100).toNumber()) : 0} aria-valuemin={0} aria-valuemax={100} aria-label="Percentage of fees paid">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${info.charged.greaterThan(0) ? Math.min(100, info.paid.dividedBy(info.charged).times(100).toNumber()) : 0}%` }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Actions</CardTitle>
              <CardDescription>Fees, record corrections, enrolment status, and login management.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <ActionDialog
                title="Assign fee"
                description={`Defaults to the programme fee (${formatMoney(student.programme.defaultFee)}). Assigning the same fee twice is rejected.`}
                triggerLabel="Assign fee"
                triggerClassName="w-full"
              >
                <AssignFeeForm
                  presetStudentId={student.id}
                  defaultAmount={student.programme.defaultFee.toString()}
                  defaultDescription={`${student.programme.name} ${student.academicYear} tuition`}
                />
              </ActionDialog>
              <ActionDialog
                title="Edit record"
                description="Correct name, email, date of birth, programme or academic year. The Student ID never changes; status is changed separately with a reason."
                triggerLabel="Edit record"
                triggerVariant="outline"
                triggerClassName="w-full"
              >
                <EditStudentForm
                  student={{
                    id: student.id,
                    fullName: student.fullName,
                    email: student.email,
                    dateOfBirth: student.dateOfBirth.toISOString().slice(0, 10),
                    programmeId: student.programmeId,
                    academicYear: student.academicYear,
                  }}
                  programmes={programmes.map((p) => ({ id: p.id, code: p.code, name: p.name, defaultFee: p.defaultFee.toString() }))}
                />
              </ActionDialog>
              <ActionDialog
                title="Change enrolment status"
                description={`Current status: ${student.enrolmentStatus}. The change and reason are stored in the status history.`}
                triggerLabel="Change status"
                triggerVariant="outline"
                triggerClassName="w-full"
              >
                <StatusChangeForm studentId={student.id} currentStatus={student.enrolmentStatus} />
              </ActionDialog>
              <ActionDialog
                title={student.user ? "Reset password" : "Create login"}
                description={
                  student.user
                    ? "Resetting the password takes effect immediately; existing sessions are not revoked (stateless tokens)."
                    : "This student does not have a login yet — create one with an initial password."
                }
                triggerLabel={student.user ? "Reset password" : "Create login"}
                triggerVariant="outline"
                triggerClassName="w-full"
              >
                <LoginAdminForm studentId={student.id} mode={student.user ? "reset" : "create"} />
              </ActionDialog>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
