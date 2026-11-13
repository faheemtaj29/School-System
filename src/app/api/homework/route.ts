import { homeworkController } from "@/backend/controllers/homework.controller";

export const GET = homeworkController.list;
export const POST = homeworkController.create;
