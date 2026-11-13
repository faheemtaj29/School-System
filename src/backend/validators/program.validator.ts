import { z } from "zod";

export const programSchema = z.object({
  code: z.string().trim().min(1).max(30).regex(/^[a-zA-Z0-9_-]+$/).transform(value => value.toUpperCase()),
  name: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(100),
  level: z.enum(["school", "college", "undergraduate", "postgraduate", "diploma"]),
  durationYears: z.coerce.number().int().min(1).max(12),
  semesters: z.coerce.number().int().min(1).max(24),
  requiredCredits: z.coerce.number().int().min(0).max(1000),
  status: z.enum(["active", "archived"]).default("active"),
});
