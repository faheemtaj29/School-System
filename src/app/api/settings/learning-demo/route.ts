import { resetController } from "@/backend/controllers/reset.controller";

/** GET status · POST load the learning demo · DELETE { confirm: "DELETE" } remove it (admin) */
export const GET = resetController.learningDemoStatus;
export const POST = resetController.learningDemoLoad;
export const DELETE = resetController.learningDemoRemove;
