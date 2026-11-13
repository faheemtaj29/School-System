import { chatController } from "@/backend/controllers/chat.controller";

export const GET = chatController.publicGet;
export const POST = chatController.publicPost;
