import { feeBillingController } from "@/backend/controllers/feeBilling.controller";

export const GET = feeBillingController.monthlyRunHistory;
export const POST = feeBillingController.generateMonth;
