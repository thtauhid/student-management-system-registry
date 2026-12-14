import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Overview" };

export default function MyOverviewPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">My Overview</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Your deadlines, fees, and published results will appear here.
      </p>
    </div>
  );
}
