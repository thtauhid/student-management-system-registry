import { describe, expect, it } from "vitest";
import { csvEscape, toCsv } from "@/lib/csv";

describe("csvEscape", () => {
  it("quotes fields containing commas, quotes, or newlines", () => {
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralises spreadsheet formula injection", () => {
    expect(csvEscape("=2+5+cmd")).toBe("'=2+5+cmd");
    expect(csvEscape("+SUM(A1:A10)")).toBe("'+SUM(A1:A10)");
    expect(csvEscape("@2+5")).toBe("'@2+5");
  });

  it("leaves plain and negative numbers untouched", () => {
    expect(csvEscape("-5000.00")).toBe("-5000.00");
    expect(csvEscape("9250.00")).toBe("9250.00");
    expect(csvEscape(42)).toBe("42");
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
  });
});

describe("toCsv", () => {
  it("builds a header + rows document", () => {
    const csv = toCsv(["A", "B"], [[1, "x,y"], [2, null]]);
    expect(csv).toContain("A,B");
    expect(csv).toContain('1,"x,y"');
    expect(csv).toContain("2,");
  });
});
