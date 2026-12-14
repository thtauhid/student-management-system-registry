import { Prisma } from "@prisma/client";

// Money is always Decimal (never float) and a student's balance is always
// computed from charges minus payments — never stored, so it cannot go stale.

export function toMoney(value: string | number | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export function balanceOf(
  charges: { amount: Prisma.Decimal }[],
  payments: { amount: Prisma.Decimal }[],
): Prisma.Decimal {
  const charged = charges.reduce((sum, c) => sum.plus(c.amount), new Prisma.Decimal(0));
  const paid = payments.reduce((sum, p) => sum.plus(p.amount), new Prisma.Decimal(0));
  return charged.minus(paid);
}

export function isOverdue(balance: Prisma.Decimal, earliestDueDate: Date | null, now = new Date()): boolean {
  return balance.greaterThan(0) && earliestDueDate !== null && earliestDueDate.getTime() < now.getTime();
}

// Days between today and the earliest fee due date (negative = not yet due).
export function daysOverdue(earliestDueDate: Date | null, now = new Date()): number {
  if (!earliestDueDate) return 0;
  const ms = now.getTime() - earliestDueDate.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}
