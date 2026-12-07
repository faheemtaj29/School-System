/**
 * Public website content (singleton) + admission applications from the site.
 */
import { Schema, models, model, Types } from "mongoose";

export interface ISiteBlock {
  title: string;
  text?: string;
  icon?: string;
}

export interface ISiteSlide {
  imageUrl: string;
  title: string;
  subtitle?: string;
  credit?: string;
}

export interface ISiteContent {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  aboutTitle: string;
  aboutBody: string;
  features: ISiteBlock[];
  stats: ISiteBlock[];
  admissionsTitle: string;
  admissionsBody: string;
  contactTitle: string;
  contactBody: string;
  email?: string;
  phone?: string;
  address?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  whatsapp?: string;
  layout?: "classic" | "editorial";
  slides?: ISiteSlide[];
  showCourses: boolean;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BlockSchema = new Schema<ISiteBlock>(
  {
    title: { type: String, required: true, trim: true },
    text: String,
    icon: String,
  },
  { _id: false }
);

const SiteContentSchema = new Schema<ISiteContent>(
  {
    brandName: { type: String, default: "School Management System" },
    tagline: { type: String, default: "Learning without limits" },
    heroTitle: { type: String, default: "Admissions are open for the new session" },
    heroSubtitle: {
      type: String,
      default:
        "On-campus and online programs across all our branches — certificates, diplomas and short courses taught by qualified teachers.",
    },
    heroCtaLabel: { type: String, default: "Apply Now" },
    aboutTitle: { type: String, default: "About our school" },
    aboutBody: {
      type: String,
      default:
        "We combine a strong academic foundation with modern distance learning so every student can study on campus or from home.",
    },
    features: {
      type: [BlockSchema],
      default: [
        { title: "Qualified teachers", text: "Experienced faculty across every subject." },
        { title: "Live & recorded classes", text: "Attend live or watch recordings anytime." },
        { title: "Multi-campus", text: "Study at the branch closest to you." },
      ],
    },
    stats: {
      type: [BlockSchema],
      default: [
        { title: "1200+", text: "Students" },
        { title: "80+", text: "Teachers" },
        { title: "40+", text: "Courses" },
      ],
    },
    admissionsTitle: { type: String, default: "Apply for admission" },
    admissionsBody: {
      type: String,
      default: "Fill the form and our admissions office will contact you within two working days.",
    },
    contactTitle: { type: String, default: "Get in touch" },
    contactBody: { type: String, default: "We are here to answer your questions." },
    email: String,
    phone: String,
    address: String,
    facebook: String,
    instagram: String,
    youtube: String,
    linkedin: String,
    whatsapp: String,
    layout: { type: String, enum: ["classic", "editorial"], default: "classic" },
    slides: { type: [{ imageUrl: String, title: String, subtitle: String, credit: String }], default: [] },
    showCourses: { type: Boolean, default: true },
    published: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SiteContent =
  models.SiteContent || model<ISiteContent>("SiteContent", SiteContentSchema);

export interface IAdmission {
  applicantId?: Types.ObjectId;
  studentId?: Types.ObjectId;
  enrollmentStartedAt?: Date;
  photoData?: string;
  photoUpdatedAt?: Date;
  challan?: { number: string; lines: { head: string; amount: number; taxCode?: string; taxAccount?: string }[]; amount: number; dueDate: Date; status: "pending" | "awaiting-fee-setup"; feeId?: Types.ObjectId };
  /** Student */
  applicantName: string;
  gender?: "male" | "female" | "other";
  dateOfBirth?: Date;
  placeOfBirth?: string;
  nationality?: string;
  religion?: string;
  bloodGroup?: string;
  /** Student CNIC or Form-B (under 18). */
  studentCnic?: string;
  previousSchool?: string;
  previousClass?: string;
  lastResult?: string;
  /** Guardian / parents */
  guardianName?: string;
  guardianRelation?: "father" | "mother" | "guardian" | "other";
  guardianCnic?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianOccupation?: string;
  motherName?: string;
  motherCnic?: string;
  motherPhone?: string;
  motherOccupation?: string;
  /** Contact & address */
  email?: string;
  phone: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  /** Emergency */
  emergencyName?: string;
  emergencyPhone?: string;
  emergencyRelation?: string;
  /** Application */
  branchCode: string;
  academicYear?: string;
  interest: "school" | "course";
  classApplied?: string;
  courseId?: Types.ObjectId;
  transportRequired?: boolean;
  medicalNotes?: string;
  howHeard?: string;
  message?: string;
  declaration: boolean;
  status: "new" | "contacted" | "test" | "merit" | "waiting" | "offered" | "enrolled" | "rejected";
  createdAt: Date;
  updatedAt: Date;
}

const AdmissionSchema = new Schema<IAdmission>(
  {
    applicantId: { type: Schema.Types.ObjectId, ref: "AdmissionApplicant" },
    studentId: { type: Schema.Types.ObjectId, ref: "Student" },
    enrollmentStartedAt: Date,
    photoData: { type: String, select: false },
    photoUpdatedAt: Date,
    challan: { number: String, lines: [{ head: String, amount: Number, taxCode: String, taxAccount: String }], amount: Number, dueDate: Date, status: String, feeId: { type: Schema.Types.ObjectId, ref: "Fee" } },
    applicantName: { type: String, required: true, trim: true },
    gender: { type: String, enum: ["male", "female", "other"] },
    dateOfBirth: Date,
    placeOfBirth: String,
    nationality: { type: String, default: "Pakistani" },
    religion: String,
    bloodGroup: String,
    studentCnic: { type: String, trim: true },
    previousSchool: String,
    previousClass: String,
    lastResult: String,
    guardianName: String,
    guardianRelation: {
      type: String,
      enum: ["father", "mother", "guardian", "other"],
      default: "father",
    },
    guardianCnic: { type: String, trim: true },
    guardianPhone: String,
    guardianEmail: { type: String, lowercase: true, trim: true },
    guardianOccupation: String,
    motherName: String,
    motherCnic: { type: String, trim: true },
    motherPhone: String,
    motherOccupation: String,
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: String,
    address: String,
    city: String,
    province: String,
    postalCode: String,
    emergencyName: String,
    emergencyPhone: String,
    emergencyRelation: String,
    branchCode: { type: String, required: true, uppercase: true, trim: true },
    academicYear: String,
    interest: { type: String, enum: ["school", "course"], default: "school" },
    classApplied: String,
    courseId: { type: Schema.Types.ObjectId, ref: "Course" },
    transportRequired: { type: Boolean, default: false },
    medicalNotes: String,
    howHeard: String,
    message: String,
    declaration: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["new", "contacted", "test", "merit", "waiting", "offered", "enrolled", "rejected"],
      default: "new",
    },
  },
  { timestamps: true }
);

AdmissionSchema.index({ applicantId: 1 }, { unique: true, partialFilterExpression: { applicantId: { $exists: true } } });

export const Admission = models.Admission || model<IAdmission>("Admission", AdmissionSchema);

/** Public career application, submitted by a verified website applicant account. */
export interface ICareerApplication {
  applicantId: Types.ObjectId;
  jobId?: Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  position: string;
  experienceYears?: number;
  qualification?: string;
  cvUrl?: string;
  coverNote?: string;
  status: "new" | "shortlisted" | "interview" | "offered" | "rejected";
  createdAt: Date;
  updatedAt: Date;
}

const CareerApplicationSchema = new Schema<ICareerApplication>({
  applicantId: { type: Schema.Types.ObjectId, ref: "AdmissionApplicant", required: true, index: true },
  jobId: { type: Schema.Types.ObjectId, ref: "CareerJob" },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  position: { type: String, required: true, trim: true },
  experienceYears: { type: Number, min: 0, max: 80 },
  qualification: String,
  cvUrl: String,
  coverNote: String,
  status: { type: String, enum: ["new", "shortlisted", "interview", "offered", "rejected"], default: "new" },
}, { timestamps: true });
CareerApplicationSchema.index({ applicantId: 1, createdAt: -1 });
export const CareerApplication = models.CareerApplication || model<ICareerApplication>("CareerApplication", CareerApplicationSchema);

export interface ICareerJob { title: string; department?: string; location?: string; employmentType: "full_time" | "part_time" | "contract" | "internship"; qualification?: string; experience?: string; responsibilities?: string; skills?: string; salary?: string; closingDate?: Date; status: "draft" | "published" | "closed"; createdAt: Date; updatedAt: Date; }
const CareerJobSchema = new Schema<ICareerJob>({ title: { type: String, required: true, trim: true }, department: String, location: String, employmentType: { type: String, enum: ["full_time", "part_time", "contract", "internship"], default: "full_time" }, qualification: String, experience: String, responsibilities: String, skills: String, salary: String, closingDate: Date, status: { type: String, enum: ["draft", "published", "closed"], default: "draft" } }, { timestamps: true });
CareerJobSchema.index({ status: 1, closingDate: 1 });
export const CareerJob = models.CareerJob || model<ICareerJob>("CareerJob", CareerJobSchema);
