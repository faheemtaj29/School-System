import { z } from "zod";

export const attendanceSchema = z.object({
  classId: z.string().min(1),
  date: z.string().min(1),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(["present", "absent", "late", "excused"]),
      note: z.string().optional(),
    })
  ).min(1, "An attendance sheet must include at least one student"),
});

export type AttendanceInput = z.infer<typeof attendanceSchema>;
