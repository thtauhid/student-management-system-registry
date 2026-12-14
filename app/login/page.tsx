import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Sign in — Registry" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(session.role === "STAFF" ? "/dashboard" : "/my");

  return (
    <main className="grid min-h-screen place-items-center bg-[#17233b] p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block font-bold tracking-tight">Student Management</span>
              <span className="block text-xs text-muted-foreground">Registry Module</span>
            </span>
          </div>
          <div>
            <CardTitle className="text-2xl">Sign in</CardTitle>
            <CardDescription>
              Staff and students sign in with the email address the Registry gave them.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Suspense>
            <LoginForm />
          </Suspense>
          <Alert>
            <AlertTitle>Demo accounts (seeded data)</AlertTitle>
            <AlertDescription>
              Staff: <span className="font-mono">amina@staff.local</span> / staff-demo-pass
              <br />
              Student: <span className="font-mono">fatima@student.local</span> / student-demo-pass
              <br />
              <span className="text-muted-foreground">Demo credentials for assessment only — not real accounts.</span>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </main>
  );
}
