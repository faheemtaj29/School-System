import { documentSendController } from "@/backend/controllers/documentSend.controller";

export const runtime = "nodejs";
export const maxDuration = 90;
export const POST = documentSendController.send;
