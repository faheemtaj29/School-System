import { z } from "zod";
import { accessRoleService } from "@/backend/services/accessRole.service";
import { firstZodError, fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";

const roleInput = z.object({
  kind: z.literal("role"),
  key: z.string().optional(),
  name: z.string().trim().min(3).max(80),
  permissions: z.array(z.string()).max(20),
  isActive: z.boolean().optional(),
});
const userInput = z.object({
  kind: z.literal("user"),
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  password: z.string().min(10).max(128),
  accessRoleKey: z.string().min(3),
});
const assignInput = z.object({
  kind: z.literal("assign"),
  userId: z.string().regex(/^[a-f\d]{24}$/i),
  accessRoleKey: z.string().min(3),
  isActive: z.boolean(),
});

export async function GET() {
  const { session, error } = await requireAuth(["admin"]);
  if (error) return error;
  try { return jsonOk(await accessRoleService.list(session!)); }
  catch (cause) { return fromServiceError(cause); }
}

export async function POST(req: Request) {
  const { session, error } = await requireAuth(["admin"]);
  if (error) return error;
  try {
    const body = await req.json();
    if (body.kind === "role") {
      const parsed = roleInput.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await accessRoleService.saveRole(session!, parsed.data), 201);
    }
    if (body.kind === "user") {
      const parsed = userInput.safeParse(body);
      if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
      return jsonOk(await accessRoleService.createUser(session!, parsed.data), 201);
    }
    const parsed = assignInput.safeParse(body);
    if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
    return jsonOk(await accessRoleService.assignUser(session!, parsed.data));
  } catch (cause) { return fromServiceError(cause); }
}
