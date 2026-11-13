import { frontDeskController } from "@/backend/controllers/frontdesk.controller";

export const GET = frontDeskController.list;
export const POST = frontDeskController.create;
