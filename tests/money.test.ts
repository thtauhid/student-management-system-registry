import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { balanceOf, isOverdue, daysOverdue } from "@/lib/money";

const D = (v: string) => new Prisma.Decimal(v);

describe("balanceOf", () => {
  it("subtracts payments from charges exactly (Decimal, no float drift)", () => {
    const balance = balanceOf(
      [{ amount: D("9250.00") }],
      [{ amount: D("5000.00") }, { amount: D("3000.00") }],
    );
    expect(balance.toFixed(2)).toBe("1250.00");
  });

  it("can go negative (credit) when overpaid", () => {
    const balance = balanceOf([{ amount: D("100.00") }], [{ amount: D("153.33") }]);
    expect(balance.toFixed(2)).toBe("-53.33");
  });

  it("handles the 0.1 + 0.2 float trap", () => {
    const balance = balanceOf([{ amount: D("0.10") }, { amount: D("0.20") }], []);
    expect(balance.toFixed(2)).toBe("0.30");
  });
});

describe("overdue", () => {
  const now = new Date("2026-12-14T12:00:00Z");

  it("is overdue only when balance > 0 and due date has passed", () => {
    expect(isOverdue(D("10"), new Date("2026-12-01T00:00:00Z"), now)).toBe(true);
    expect(isOverdue(D("10"), new Date("2026-12-20T00:00:00Z"), now)).toBe(false); // not due yet
    expect(isOverdue(D("0"), new Date("2026-12-01T00:00:00Z"), now)).toBe(false); // paid off
    expect(isOverdue(D("-5"), new Date("2026-12-01T00:00:00Z"), now)).toBe(false); // credit
    expect(isOverdue(D("10"), null, now)).toBe(false); // no due date
  });

  it("counts whole days overdue", () => {
    expect(daysOverdue(new Date("2026-12-01T12:00:00Z"), now)).toBe(13);
    expect(daysOverdue(new Date("2026-12-20T12:00:00Z"), now)).toBe(-6);
  });
});
