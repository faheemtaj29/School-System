import { gradeFor } from "@/lib/gradingScale";

/**
 * Letter grade from a percentage — used on result cards, transcripts and marks entry.
 * `passMark` is the school (or paper) pass percentage: below it the grade is always F.
 */
export function gradeOf(percent: number, passMark = 40) {
  return gradeFor(percent, passMark);
}

/** 4.0 scale used for GPA / CGPA on result cards and transcripts; a failed subject earns 0. */
/** Failed in 1..max subjects: allowed to sit a supplementary (compartment) exam instead of repeating the year. */
export function supplyEligible(failed: number, max: number) {
  return max > 0 && failed > 0 && failed <= max;
}

export function gpaPoints(percent: number, passMark = 40) {
  if (percent < passMark) return 0;
  if (percent >= 85) return 4.0;
  if (percent >= 80) return 3.7;
  if (percent >= 75) return 3.3;
  if (percent >= 70) return 3.0;
  if (percent >= 65) return 2.7;
  if (percent >= 60) return 2.3;
  if (percent >= 55) return 2.0;
  if (percent >= 50) return 1.7;
  if (percent >= 45) return 1.3;
  return 1.0;
}

/** Short remark printed on result cards from the overall percentage. */
export function remarkOf(percent: number, passed: boolean) {
  if (!passed) return "Needs improvement — must clear failed subjects.";
  if (percent >= 90) return "Outstanding performance. Keep it up!";
  if (percent >= 80) return "Excellent work.";
  if (percent >= 70) return "Very good.";
  if (percent >= 60) return "Good — can do better.";
  if (percent >= 50) return "Satisfactory.";
  return "Passed — work harder.";
}

/**
 * Classes whose final examination is conducted by an external board (matric / intermediate,
 * i.e. 9–12): the school's own exams there are internal assessments, not the final result.
 */
export function isBoardClass(cls?: { stage?: string | null; name?: string | null } | null) {
  if (!cls) return false;
  if (cls.stage) return cls.stage === "secondary" || cls.stage === "intermediate";
  return /(^|[^0-9a-z])(9|10|11|12|ix|x|xi|xii|9th|10th|11th|12th|matric|inter|fsc|ics|fa|icom)([^0-9a-z]|$)/i.test(cls.name || "");
}
