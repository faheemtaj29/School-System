/**
 * The grade ladder shared by every academic document. The bottom of the ladder follows the
 * school's pass mark (Settings → pass %), so "Pass" and the letter grade can never disagree:
 * anything below the pass mark is F, whatever the mark is.
 */
const BANDS: [number, string][] = [
  [80, "A+"],
  [70, "A"],
  [60, "B"],
  [50, "C"],
];

export function gradeFor(percent: number, passMark = 40) {
  if (percent < passMark) return "F";
  for (const [min, grade] of BANDS) if (percent >= min) return grade;
  return "D";
}

/** "A+ 80%+ · A 70–79 · B 60–69 · C 50–59 · D 40–49 · F below 40" for the footer of a document. */
export function gradingScaleText(passMark = 40) {
  const parts: string[] = [];
  let upper: number | null = null;
  for (const [min, grade] of BANDS) {
    if (upper !== null && upper <= passMark) break;
    const from = Math.max(min, passMark);
    parts.push(upper === null ? `${grade} ${from}%+` : `${grade} ${from}–${upper - 1}`);
    upper = min;
  }
  if (passMark < 50) parts.push(`D ${passMark}–49`);
  parts.push(`F below ${passMark}`);
  return parts.join(" · ");
}
