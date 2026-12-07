import { noticeController } from "@/backend/controllers/modules.controller";

export const GET = noticeController.get;
export const PATCH = noticeController.update;
export const DELETE = noticeController.remove;
