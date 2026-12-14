import type { Metadata } from "next";
import { listProgrammes } from "@/lib/queries";
import { StudentForm } from "@/components/student-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Add a Student — Registry" };

export default async function NewStudentPage() {
  const programmes = await listProgrammes();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Add a student</h1>
        <p className="mt-1 text-sm text-muted-foreground">Create a student record. A unique Student ID is generated automatically on save.</p>
      </div>
      <Alert>
        <AlertTitle>Student ID is generated for you</AlertTitle>
        <AlertDescription>
          IDs follow the pattern SMS-&lt;academic year&gt;-&lt;sequence&gt; (for example SMS-2026-0007) and are allocated atomically, so two enrolments at once can never collide.
        </AlertDescription>
      </Alert>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Student details</CardTitle>
        </CardHeader>
        <CardContent>
          <StudentForm
            programmes={programmes.map((p) => ({ id: p.id, code: p.code, name: p.name, defaultFee: p.defaultFee.toString() }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
