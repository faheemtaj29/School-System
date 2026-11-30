import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { dbConnect } from "@/backend/config/database";
import { AdmissionApplicant } from "@/backend/models/AdmissionApplicant";
import { hashPassword, verifyPassword } from "@/backend/lib/password";
import { messagingService } from "@/backend/services/messaging.service";
import { ServiceError } from "@/backend/types";
import { env } from "@/backend/config/env";
import { mailReady, sendMail } from "@/backend/lib/mailer";

const COOKIE = "school_applicant";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const codeDigest = (email: string, code: string) => createHmac("sha256", env.jwtSecret).update(`${email}:${code}`).digest("hex");

async function start(applicant: { _id: unknown }) {
  const token = randomBytes(32).toString("base64url");
  await AdmissionApplicant.updateOne({ _id: applicant._id }, { $set: { sessionHash: digest(token), sessionExpiresAt: new Date(Date.now() + 7 * 86400_000) } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 7 * 86400 });
}

export async function currentApplicant() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  await dbConnect();
  return AdmissionApplicant.findOne({ sessionHash: digest(token), sessionExpiresAt: { $gt: new Date() }, verifiedAt: { $exists: true } }).select("_id email phone verifiedAt").lean();
}

export const admissionApplicantService = {
  async signup(emailValue: string, phone: string, password: string) {
    await dbConnect();
    const email = emailValue.toLowerCase().trim();
    const existing = await AdmissionApplicant.findOne({ email });
    if (existing?.verifiedAt) throw new ServiceError("CONFLICT", "This applicant email already has an account. Sign in instead.", 409);
    if (existing?.lastCodeAt && Date.now() - existing.lastCodeAt.getTime() < 60_000) throw new ServiceError("VALIDATION", "Wait one minute before requesting another code.", 429);
    const code = String(randomInt(100000, 1000000));
    await AdmissionApplicant.findOneAndUpdate({ email }, {
      $set: { phone: phone.trim(), passwordHash: await hashPassword(password), codeHash: codeDigest(email, code), codeExpiresAt: new Date(Date.now() + 10 * 60_000), codeAttempts: 0, lastCodeAt: new Date() },
    }, { upsert: true, new: true });
    if (mailReady()) {
      await sendMail({ to: email, subject: "Your school verification code", text: `Your verification code is ${code}. It expires in 10 minutes. If you did not request this code, ignore this email.` });
      return { email, delivery: "email" };
    }
    const delivery = await messagingService.sendOne(phone, `School verification code: ${code}. It expires in 10 minutes.`);
    return { email, delivery: delivery.sent ? "phone" : "office" };
  },
  async pending() {
    await dbConnect();
    return AdmissionApplicant.find({ verifiedAt: { $exists: false } }).select("email phone createdAt lastCodeAt").sort({ createdAt: -1 }).limit(100).lean();
  },
  async issueOfficeCode(emailValue: string) {
    await dbConnect();
    const email = emailValue.toLowerCase().trim();
    const applicant = await AdmissionApplicant.findOne({ email, verifiedAt: { $exists: false } });
    if (!applicant) throw new ServiceError("NOT_FOUND", "Pending applicant not found", 404);
    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    await AdmissionApplicant.updateOne({ _id: applicant._id }, { $set: { codeHash: codeDigest(email, code), codeExpiresAt: expiresAt, codeAttempts: 0, lastCodeAt: new Date() } });
    return { email, phone: applicant.phone, code, expiresAt };
  },
  async verify(emailValue: string, code: string) {
    await dbConnect();
    const email = emailValue.toLowerCase().trim();
    const applicant = await AdmissionApplicant.findOne({ email });
    if (!applicant?.codeHash || !applicant.codeExpiresAt || applicant.codeExpiresAt < new Date() || applicant.codeAttempts >= 5) throw new ServiceError("VALIDATION", "Code expired or unavailable. Request a new code.", 400);
    const expected = Buffer.from(applicant.codeHash, "hex");
    const supplied = Buffer.from(codeDigest(email, code), "hex");
    if (!timingSafeEqual(expected, supplied)) {
      await AdmissionApplicant.updateOne({ _id: applicant._id }, { $inc: { codeAttempts: 1 } });
      throw new ServiceError("VALIDATION", "Incorrect verification code.", 400);
    }
    await AdmissionApplicant.updateOne({ _id: applicant._id }, { $set: { verifiedAt: new Date() }, $unset: { codeHash: 1, codeExpiresAt: 1 } });
    await start(applicant);
    return { email };
  },
  async login(emailValue: string, password: string) {
    await dbConnect();
    const applicant = await AdmissionApplicant.findOne({ email: emailValue.toLowerCase().trim(), verifiedAt: { $exists: true } });
    if (!applicant || !await verifyPassword(password, applicant.passwordHash)) throw new ServiceError("UNAUTHORIZED", "Invalid email or password", 401);
    await start(applicant);
    return { email: applicant.email };
  },
  async logout() {
    const token = (await cookies()).get(COOKIE)?.value;
    if (token) {
      await dbConnect();
      await AdmissionApplicant.updateOne({ sessionHash: digest(token) }, { $unset: { sessionHash: 1, sessionExpiresAt: 1 } });
    }
    (await cookies()).delete(COOKIE);
  },
};
