// Single source of truth for grade classification.
// Spec: Pass >= 40, Merit >= 60, Distinction >= 70. Below 40 is "Not passed".

export type Classification = "Distinction" | "Merit" | "Pass" | "Not passed";

export function classify(score: number): Classification {
  if (score >= 70) return "Distinction";
  if (score >= 60) return "Merit";
  if (score >= 40) return "Pass";
  return "Not passed";
}
