import { fromServiceError, jsonError, jsonOk, requireAuth } from "@/backend/lib/http";
import { listHistory } from "@/backend/services/history.service";

export async function historyList(request: Request) {
  const { error } = await requireAuth(["admin"]);
  if (error) return error;
  const query = new URL(request.url).searchParams;
  const page = Number(query.get("page") || 1);
  const search = (query.get("search") || "").trim();
  const moduleName = query.get("module") || "";
  if (!Number.isInteger(page) || page < 1 || page > 10000 || search.length > 100 || moduleName.length > 50) return jsonError("Invalid history filters");
  try { return jsonOk(await listHistory({ page, search, module: moduleName })); }
  catch (error) { return fromServiceError(error); }
}
