import { describe, expect, it } from "vitest";
import { classify } from "@/lib/classify";

describe("classify", () => {
  it("labels boundary scores correctly", () => {
    expect(classify(0)).toBe("Not passed");
    expect(classify(39)).toBe("Not passed");
    expect(classify(40)).toBe("Pass");
    expect(classify(59)).toBe("Pass");
    expect(classify(60)).toBe("Merit");
    expect(classify(69)).toBe("Merit");
    expect(classify(70)).toBe("Distinction");
    expect(classify(100)).toBe("Distinction");
  });
});
