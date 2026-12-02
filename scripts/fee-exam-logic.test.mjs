import test from "node:test";
import assert from "node:assert/strict";

import { applyConcession, cleanLines, concessionFor, roundMoney } from "../src/backend/lib/feeMath.ts";
import { gradeFromPct, sumComponents } from "../src/backend/lib/examMath.ts";

test("roundMoney rounds to two decimals", () => {
  assert.equal(roundMoney(1.005), 1.01);
  assert.equal(roundMoney(10.3333), 10.33);
  assert.equal(roundMoney(0), 0);
});

test("cleanLines trims, drops empty heads, and rejects invalid totals", () => {
  const cleaned = cleanLines([
    { head: " Tuition ", amount: 1000 },
    { head: " ", amount: 500 },
    { head: "Lab", amount: 250.5 },
  ]);
  assert.deepEqual(cleaned, [
    { head: "Tuition", amount: 1000, taxCode: undefined, taxAccount: undefined },
    { head: "Lab", amount: 250.5, taxCode: undefined, taxAccount: undefined },
  ]);

  assert.throws(() => cleanLines([{ head: "", amount: 10 }]), /Add at least one fee head/);
  assert.throws(() => cleanLines([{ head: "Tuition", amount: 0 }]), /Enter an amount on at least one fee head/);
});

test("concessionFor uses defaults and explicit percentages", () => {
  assert.deepEqual(concessionFor({ discountType: "none" }), { type: "none", percent: 0 });
  assert.deepEqual(concessionFor({ discountType: "teacher_child" }), { type: "teacher_child", percent: 50 });
  assert.deepEqual(concessionFor({ discountType: "custom", discountPercent: 15 }), { type: "custom", percent: 15 });
});

test("applyConcession calculates gross, discount and net", () => {
  assert.deepEqual(applyConcession(1000, { discountType: "sibling" }), {
    originalAmount: 1000,
    amount: 750,
    discountPercent: 25,
    discountAmount: 250,
    discountType: "sibling",
  });
  assert.deepEqual(applyConcession(999, { discountType: "none" }), {
    originalAmount: 999,
    amount: 999,
    discountPercent: 0,
    discountAmount: 0,
    discountType: "none",
  });
});

test("sumComponents sums all exam components safely", () => {
  assert.equal(sumComponents(null), 0);
  assert.equal(sumComponents({ theory: 70, viva: 10, assignment: 10, attendance: 5, project: 5 }), 100);
  assert.equal(sumComponents({ theory: 55 }), 55);
});

test("gradeFromPct maps percentages to grades", () => {
  assert.equal(gradeFromPct(95), "A+");
  assert.equal(gradeFromPct(80), "A");
  assert.equal(gradeFromPct(79), "B+");
  assert.equal(gradeFromPct(60), "B");
  assert.equal(gradeFromPct(50), "C");
  assert.equal(gradeFromPct(40), "D");
  assert.equal(gradeFromPct(39), "F");
});
