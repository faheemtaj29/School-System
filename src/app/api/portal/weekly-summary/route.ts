import { masteryController } from "@/backend/controllers/mastery.controller";

/** GET — a child's last seven days (quizzes and attendance) */
export const GET = masteryController.weekly;
