import { z } from "zod";

export const subjectSchema = z.object({
  name: z.string().min(1),
  code: z.string().min(1),
  description: z.string().optional(),
  credits: z.coerce.number().min(0).default(1),
  stage: z.string().optional(),
  markComponents: z.array(z.object({
    key: z.string().trim().min(1).max(30),
    label: z.string().trim().min(1).max(40),
    maxMarks: z.coerce.number().min(1).max(1000),
  })).max(10).optional(),
}).superRefine((data, ctx) => {
  const keys = new Set<string>();
  for (const [index, part] of (data.markComponents ?? []).entries()) {
    if (keys.has(part.key)) ctx.addIssue({ code: "custom", path: ["markComponents", index, "key"], message: "Marks heads must have unique keys" });
    keys.add(part.key);
  }
  if ((data.markComponents ?? []).reduce((sum, part) => sum + part.maxMarks, 0) > 1000) {
    ctx.addIssue({ code: "custom", path: ["markComponents"], message: "Total marks cannot exceed 1000" });
  }
});

export type SubjectInput = z.infer<typeof subjectSchema>;
