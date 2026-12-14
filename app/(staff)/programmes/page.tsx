import type { Metadata } from "next";
import Link from "next/link";
import { listProgrammes } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { ProgrammeForm } from "@/components/programme-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Programmes — Registry" };

export default async function ProgrammesPage() {
  const programmes = await listProgrammes();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Programmes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fee amounts default from the programme when staff assign a fee to a student.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>All programmes</CardTitle>
            <CardDescription>
              Changing a programme fee only affects fees assigned afterwards — existing charges are untouched.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Programme</TableHead>
                  <TableHead className="text-right">Default fee</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead className="text-right"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {programmes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-semibold">
                      <Link href={`/programmes/${p.id}`} className="hover:underline">{p.code}</Link>
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link href={`/programmes/${p.id}`} className="hover:underline">{p.name}</Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(p.defaultFee)}</TableCell>
                    <TableCell>{p.durationYears ? `${p.durationYears} ${p.durationYears === 1 ? "year" : "years"}` : "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{p._count.students}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/programmes/${p.id}`}>View students</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {programmes.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      No programmes yet — add the first one on the right.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add a programme</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgrammeForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
