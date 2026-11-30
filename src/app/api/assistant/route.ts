import { assistantController } from "@/backend/controllers/assistant.controller";

export const GET = assistantController.status;
export const POST = assistantController.ask;
