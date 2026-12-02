export function sumComponents(c?: { theory?: number; viva?: number; assignment?: number; attendance?: number; project?: number } | null) {
  if (!c) return 0;
  return (c.theory ?? 0) + (c.viva ?? 0) + (c.assignment ?? 0) + (c.attendance ?? 0) + (c.project ?? 0);
}

export function gradeFromPct(pct: number) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 40) return "D";
  return "F";
}
