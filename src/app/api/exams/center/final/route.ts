import { examCenterController } from "@/backend/controllers/examCenter.controller";

/** GET ?year&classId — final result of the academic year (terms combined by weight) */
export const GET = examCenterController.finalResult;
