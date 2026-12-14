import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard — Registry" };

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Registry Dashboard</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Outstanding fees, submissions awaiting grades, and deadlines closing soon will appear here.
      </p>
    </div>
  );
}
