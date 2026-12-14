import type { Metadata } from "next";
import Link from "next/link";
import type { EnrolmentStatus } from "@prisma/client";
import { listProgrammes, listStudents, balanceInfoFor } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Students — Registry" };

const STATUSES: EnrolmentStatus[] = ["Enrolled", "Deferred", "Withdrawn", "Completed"];

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; programme?: string; status?: string }> }) {
  const params = await searchParams;
  const status = STATUSES.includes(params.status as EnrolmentStatus) ? (params.status as EnrolmentStatus) : undefined;
  const [students, programmes] = await Promise.all([
    listStudents({ search: params.q, programmeId: params.programme, status }),
    listProgrammes(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Students</h1>
          <p className="mt-1 text-sm text-muted-foreground">Search and filter student records. Balances update in real time as fees and payments are recorded.</p>
        </div>
        <Button asChild>
          <Link href="/students/new">Add student</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{students.length} {students.length === 1 ? "student" : "students"}</CardTitle>
          <CardDescription>Select a student to view fees, submissions, results, and history.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form method="get" action="/students" className="flex flex-wrap items-end gap-3">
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
                className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">All programmes</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                name="status"
                defaultValue={params.status ?? ""}
                className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="outline">Filter</Button>
            {(params.q || params.programme || params.status) && (
              <Button type="button" variant="ghost" asChild>
                <Link href="/students">Clear</Link>
              </Button>
            )}
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Programme</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Balance</TableHead>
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
                      <span className="font-medium">{student.fullName}</span>
                      <span className="block text-xs text-muted-foreground">{student.email}</span>
                    </TableCell>
                    <TableCell>{student.programme.name}</TableCell>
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
              {students.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    No students match these filters. Try clearing the search or add a new student.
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
