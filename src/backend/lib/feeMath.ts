export const DISCOUNT_DEFAULTS: Record<string, number> = {
  none: 0,
  teacher_child: 50,
  staff_child: 40,
  sibling: 25,
  merit: 100,
  need_based: 30,
  custom: 0,
};

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function cleanLines(lines: { head: string; amount: number; taxCode?: string; taxAccount?: string }[]) {
  const cleaned = lines
    .map((line) => ({
      head: line.head.trim(),
      amount: roundMoney(Number(line.amount) || 0),
      taxCode: line.taxCode,
      taxAccount: line.taxAccount,
    }))
    .filter((line) => line.head);
  if (!cleaned.length) {
    const err = Object.assign(new Error("Add at least one fee head"), { code: "VALIDATION", status: 400, name: "ServiceError" });
    throw err;
  }
  if (cleaned.every((line) => line.amount <= 0)) {
    const err = Object.assign(new Error("Enter an amount on at least one fee head"), { code: "VALIDATION", status: 400, name: "ServiceError" });
    throw err;
  }
  return cleaned;
}

export function concessionFor(student: {
  discountType?: string | null;
  discountPercent?: number | null;
}) {
  const type = student.discountType || "none";
  if (type === "none") return { type, percent: 0 };
  const percent =
    student.discountPercent != null && student.discountPercent > 0
      ? student.discountPercent
      : DISCOUNT_DEFAULTS[type] ?? 0;
  return { type, percent };
}

export function applyConcession(
  gross: number,
  student: { discountType?: string | null; discountPercent?: number | null }
) {
  const { type, percent } = concessionFor(student);
  const discountAmount = roundMoney((gross * percent) / 100);
  const amount = roundMoney(Math.max(0, gross - discountAmount));
  return {
    originalAmount: gross,
    amount,
    discountPercent: percent,
    discountAmount,
    discountType: type,
  };
}
