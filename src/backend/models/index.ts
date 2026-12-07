/**
 * Mongoose models (MongoDB collections).
 *
 * One file = one collection.
 * Related refs use populate() inside services.
 */
export { User } from "./User";
export { ClassModel } from "./Class";
export { Subject } from "./Subject";
export { Teacher } from "./Teacher";
export { Student } from "./Student";
export { Attendance } from "./Attendance";
export { Exam } from "./Exam";
export { Fee } from "./Fee";
export { SemesterRegistration } from "./SemesterRegistration";
export { Settings } from "./Settings";
export { MessageAttachment } from "./MessageAttachment";
export { AcademicSession } from "./AcademicSession";
// Normalized Mongo collections are registered first, then populated from legacy
// documents before the PostgreSQL data transfer begins.
export { Campus, StudentEnrollment, Guardian, StudentGuardian, StudentDocument } from "./AcademicFoundation";
export { FeeHead, FeeInvoice, FeeInvoiceLine, FeeReceipt, FeePaymentAllocation, StudentConcession } from "./FeeFoundation";
export { ExamTypeMaster, ExamTerm, ExamSchedule } from "./ExamWorkflow";
export { LedgerEntry } from "./Ledger";
export { Account, Voucher, AccountingCounter, FixedBillDraft, type VoucherStatus, type VoucherType, type FixedBillStatus } from "./Accounting";
export { InventoryItem, StockVoucher, type StockVoucherType } from "./Inventory";
export { LeaveRequest, Payslip } from "./HR";
export { Notice } from "./Notice";
export { Homework } from "./Homework";
export { Timetable } from "./Timetable";
export { Course, Lecture, Enrollment, Diploma, Syllabus, Question } from "./ELearning";
export { SiteContent, Admission } from "./Site";
export { Staff } from "./Staff";
export {
  Tax,
  Warehouse,
  StockLedger,
  Customer,
  Supplier,
  AiDocument,
  AiTransaction,
  AiCorrection,
  AiAuditLog,
  WhatsAppUser,
  WhatsAppMessage,
  type AiDocumentType,
  type AiDocumentStatus,
  type AiTransactionStatus,
  type StockMovementType,
  type WhatsAppMessageDirection,
  type WhatsAppMessageType,
} from "./AiModels";
export {
  Institution,
  CustomField,
  WorkflowDefinition,
  WorkflowInstance,
  AuditEvent,
} from "./Platform";
export {
  TimetableSlot,
  LibraryBook,
  LibraryLoan,
  TransportVehicle,
  HostelRoom,
  HostelAllocation,
  MedicalVisit,
  CafeItem,
  CafeSale,
  Asset,
  ManagedDocument,
  AiJob,
} from "./CampusModules";
export { Visitor, Inquiry } from "./FrontDesk";
export { ChatThread, AssistantChat, AssistantLog, AssistantMemory, KnowledgeDoc, KnowledgeChunk } from "./Chat";
