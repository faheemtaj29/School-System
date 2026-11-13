import { examCenterController } from "@/backend/controllers/examCenter.controller";

/** GET ?termId&classId — one class's term marks register. */
export const GET = examCenterController.resultRegister;
