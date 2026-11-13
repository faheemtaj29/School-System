import { examCenterController } from "@/backend/controllers/examCenter.controller";

/** Admin: change paper heads before marks entry and save them as the subject default. */
export const PUT = examCenterController.savePaperHeads;
