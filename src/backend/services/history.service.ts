import { dbConnect } from "@/backend/config/database";
import { AuditEvent } from "@/backend/models/Platform";
import type { PipelineStage } from "mongoose";

export async function listHistory(input: { page: number; search: string; module: string }) {
  await dbConnect();
  const pipeline: PipelineStage[] = [{ $project: { at: "$createdAt", actor: "$actorName", module: { $arrayElemAt: [{ $split: ["$entity", ":"] }, 0] }, action: 1, summary: 1, recordId: "$entityId", before: 1, after: 1 } }];
  for (const collection of ["students", "teachers", "staff", "classes", "subjects", "exams"]) {
    pipeline.push({ $unionWith: { coll: collection, pipeline: [
      { $unwind: { path: "$setupHistory", includeArrayIndex: "revision" } },
      { $project: { _id: { $concat: [collection + ":", { $toString: "$_id" }, ":", { $toString: "$revision" }] }, at: "$setupHistory.at", actor: "$setupHistory.byName", module: { $literal: collection }, action: { $literal: "record history" }, summary: "$setupHistory.summary", recordId: { $toString: "$_id" }, before: "$setupHistory.snapshot.before", after: { $ifNull: ["$setupHistory.snapshot.after", "$setupHistory.snapshot"] } } },
    ] } });
  }
  if (input.module) pipeline.push({ $match: { module: input.module } });
  if (input.search) {
    const literal = input.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pipeline.push({ $match: { $or: ["summary", "actor", "recordId", "action"].map(field => ({ [field]: { $regex: literal, $options: "i" } })) } });
  }
  pipeline.push({ $sort: { at: -1, _id: -1 } }, { $facet: { records: [{ $skip: (input.page - 1) * 25 }, { $limit: 25 }], count: [{ $count: "total" }] } });
  const [result] = await AuditEvent.aggregate(pipeline);
  return { records: result.records, total: result.count[0]?.total || 0, page: input.page, pageSize: 25 };
}
