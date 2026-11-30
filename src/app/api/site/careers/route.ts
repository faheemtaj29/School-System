import { z } from "zod";
import { currentApplicant } from "@/backend/services/admissionApplicant.service";
import { CareerApplication, CareerJob } from "@/backend/models/Site";
import { dbConnect } from "@/backend/config/database";
import { jsonError, jsonOk, fromServiceError, firstZodError } from "@/backend/lib/http";

const application = z.object({
  fullName: z.string().min(2).max(120), phone: z.string().min(10).max(30), position: z.string().min(2).max(120),
  experienceYears: z.coerce.number().min(0).max(80).optional(), qualification: z.string().max(300).optional(),
  jobId: z.string().regex(/^[a-f\d]{24}$/i), cvUrl: z.string().url().max(600).optional().or(z.literal("")), coverNote: z.string().max(2000).optional(),
});

export async function GET() {
  try {
    const applicant = await currentApplicant();
    await dbConnect();
    const jobs = await CareerJob.find({ status: "published", $or: [{ closingDate: null }, { closingDate: { $gte: new Date() } }] }).sort({ createdAt: -1 }).lean();
    if (!applicant) return jsonOk({ signedIn: false, applications: [], jobs });
    const applications = await CareerApplication.find({ applicantId: applicant._id }).select("fullName position status createdAt").sort({ createdAt: -1 }).lean();
    return jsonOk({ signedIn: true, applicant: { email: applicant.email, phone: applicant.phone }, applications, jobs });
  } catch (error) { return fromServiceError(error); }
}

export async function POST(req: Request) {
  try {
    const applicant = await currentApplicant();
    if (!applicant) return jsonError("Create or sign in to your applicant account before applying.", 401);
    const parsed = application.safeParse(await req.json());
    if (!parsed.success) return jsonError(firstZodError(parsed.error.issues));
    await dbConnect();
    const data = parsed.data;
    const job = await CareerJob.findOne({ _id: data.jobId, status: "published", $or: [{ closingDate: null }, { closingDate: { $gte: new Date() } }] });
    if (!job) return jsonError("This vacancy is no longer accepting applications.", 400);
    const item = await CareerApplication.create({ ...data, jobId: job._id, position: job.title, cvUrl: data.cvUrl || undefined, applicantId: applicant._id, email: applicant.email });
    return jsonOk({ application: { _id: String(item._id), position: item.position, status: item.status } }, 201);
  } catch (error) { return fromServiceError(error); }
}
