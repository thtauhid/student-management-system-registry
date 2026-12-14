import "server-only";
import type { EnrolmentStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { balanceOf, daysOverdue, isOverdue } from "@/lib/money";

export interface BalanceInfo {
  charged: Prisma.Decimal;
  paid: Prisma.Decimal;
  balance: Prisma.Decimal;
  earliestDueDate: Date | null;
  overdue: boolean;
  daysOverdue: number;
}

export function balanceInfoFor(student: {
  feeCharges: { amount: Prisma.Decimal; dueDate: Date }[];
  payments: { amount: Prisma.Decimal }[];
}): BalanceInfo {
  const charged = balanceOf(student.feeCharges, []);
  const paid = balanceOf(student.payments, []); // payments shaped like charges (amount only)
  const balance = charged.minus(paid);
  const withDue = student.feeCharges.map((c) => c.dueDate).sort((a, b) => a.getTime() - b.getTime());
  const earliestDueDate = withDue[0] ?? null;
  return {
    charged,
    paid,
    balance,
    earliestDueDate,
    overdue: isOverdue(balance, earliestDueDate),
    daysOverdue: daysOverdue(earliestDueDate),
  };
}

const studentWithBalanceInclude = {
  programme: true,
  feeCharges: { select: { amount: true, dueDate: true } },
  payments: { select: { amount: true } },
} satisfies Prisma.StudentInclude;

export interface StudentListFilters {
  search?: string;
  programmeId?: string;
  status?: EnrolmentStatus;
}

export async function listStudents(filters: StudentListFilters = {}) {
  const where: Prisma.StudentWhereInput = {};
  if (filters.programmeId) where.programmeId = filters.programmeId;
  if (filters.status) where.enrolmentStatus = filters.status;
  if (filters.search) {
    where.OR = [
      { fullName: { contains: filters.search, mode: "insensitive" } },
      { email: { contains: filters.search, mode: "insensitive" } },
      { studentId: { contains: filters.search, mode: "insensitive" } },
    ];
  }
  return db.student.findMany({
    where,
    include: studentWithBalanceInclude,
    orderBy: { studentId: "asc" },
  });
}

export async function listProgrammes() {
  return db.programme.findMany({
    include: { _count: { select: { students: true } } },
    orderBy: { name: "asc" },
  });
}

export async function getStudentDetail(id: string) {
  return db.student.findUnique({
    where: { id },
    include: {
      programme: true,
      user: { select: { id: true, email: true, isActive: true } },
      feeCharges: { orderBy: { dueDate: "asc" } },
      payments: { orderBy: { paidAt: "desc" } },
      statusHistory: { orderBy: { changedAt: "asc" } },
      submissions: {
        include: {
          assessment: true,
          versions: { orderBy: { submittedAt: "desc" } },
          grade: true,
        },
        orderBy: { firstSubmittedAt: "desc" },
      },
    },
  });
}
