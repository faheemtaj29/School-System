const test = require("node:test");
const assert = require("node:assert/strict");

test("distance-learning materials accept the private URL returned by the upload route", async () => {
  const { materialSchema } = await import("../src/backend/validators/modules.validator.ts");
  const base = {
    courseId: "course-id",
    title: "Study guide",
    source: "file",
    fileType: "pdf",
  };
  assert.equal(materialSchema.safeParse({ ...base, url: "/api/uploads/files/materials/1764900000-123e4567-e89b-12d3-a456-426614174000-guide.pdf" }).success, true);
  assert.equal(materialSchema.safeParse({ ...base, url: "/uploads/materials/legacy-guide.pdf" }).success, true);
  assert.equal(materialSchema.safeParse({ ...base, url: "/api/uploads/files/materials/../secrets.pdf" }).success, false);
});
