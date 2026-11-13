import { chatController } from "@/backend/controllers/chat.controller";

export const GET = chatController.staffGet;
export const POST = chatController.staffReply;
