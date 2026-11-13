import { programController } from "@/backend/controllers/program.controller";

export const GET = programController.list;
export const POST = programController.save;
