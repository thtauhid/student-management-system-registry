import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  Enrolled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Deferred: "border-amber-200 bg-amber-50 text-amber-800",
  Withdrawn: "border-slate-200 bg-slate-100 text-slate-600",
  Completed: "border-blue-200 bg-blue-50 text-blue-700",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn(STATUS_STYLES[status] ?? STATUS_STYLES.Withdrawn, className)}>
      {status}
    </Badge>
  );
}
