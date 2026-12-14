"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GraduationCap, LogOut } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
}

const STAFF_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/students", label: "Students" },
  { href: "/programmes", label: "Programmes" },
  { href: "/fees", label: "Fees & Payments" },
  { href: "/assessments", label: "Assessments" },
  { href: "/results", label: "Results" },
  { href: "/audit", label: "Audit Log" },
];

const STUDENT_NAV: NavItem[] = [
  { href: "/my", label: "My Overview" },
  { href: "/my/submissions", label: "Submit Work" },
  { href: "/my/fees", label: "My Fees" },
  { href: "/my/marksheet", label: "My Marksheet" },
];

function initials(name: string | null, email: string): string {
  const source = name ?? email;
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "U") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function AppSidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const nav = user.role === "STAFF" ? STAFF_NAV : STUDENT_NAV;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="flex flex-col gap-4 bg-[#17233b] p-4 text-slate-200 lg:sticky lg:top-0 lg:h-screen">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary text-primary-foreground">
          <GraduationCap className="h-5 w-5" aria-hidden />
        </span>
        <span>
          <span className="block font-bold tracking-tight text-white">Student Management</span>
          <span className="block text-xs text-slate-400">Registry Module</span>
        </span>
      </div>
      <nav aria-label={user.role === "STAFF" ? "Staff" : "Student"} className="flex flex-wrap gap-1 lg:flex-col">
        {nav.map((item) => {
          const active =
            pathname === item.href || (item.href !== "/dashboard" && item.href !== "/my" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/10 hover:text-white",
                active && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto border-t border-white/10 pt-4 lg:mt-auto">
        <div className="flex items-center gap-3 px-1">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#24365a] text-xs font-bold text-white ring-1 ring-white/25">
            {initials(user.name, user.email)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{user.name ?? user.email}</span>
            <span className="block text-xs text-slate-400">
              {user.role === "STAFF" ? "Registry Staff" : "Student"}
            </span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}
