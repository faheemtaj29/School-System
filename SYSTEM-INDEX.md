# Sabaq source inventory

Generated from the local checkout, including current work. Production status and business relationships are in the [system graph](SYSTEM-MAP.md).

Regenerate with `node scripts/update-system-map.mjs`. Check for additions, removals or changed route mappings with `node scripts/update-system-map.mjs --check`.

**Coverage:** 76 page entry files · 170 HTTP handler files · 4 route scaffolding files · 54 services · 39 controllers · 42 model/schema files · 109 literal model registrations · 12 validators · 73 UI components.

Every file under src is listed (554 total). Deployment scripts, runtime, migrations, tests, workflows and public assets also have their own lists below.

Routes below are derived from App Router filenames. A handler marked “inspect source” uses an export shape the index does not infer. Model references are literal schema refs; dynamic references and app-side joins are explained in the system graph. The index includes source paths for both.

## Page routes

| URL | Source |
| --- | --- |
| `/academics` | [src/app/(app)/academics/page.tsx](<src/app/(app)/academics/page.tsx>) |
| `/account` | [src/app/(app)/account/page.tsx](<src/app/(app)/account/page.tsx>) |
| `/accounting` | [src/app/(app)/accounting/page.tsx](<src/app/(app)/accounting/page.tsx>) |
| `/ai-control` | [src/app/(app)/ai-control/page.tsx](<src/app/(app)/ai-control/page.tsx>) |
| `/approvals` | [src/app/(app)/approvals/page.tsx](<src/app/(app)/approvals/page.tsx>) |
| `/attendance` | [src/app/(app)/attendance/page.tsx](<src/app/(app)/attendance/page.tsx>) |
| `/campus` | [src/app/(app)/campus/page.tsx](<src/app/(app)/campus/page.tsx>) |
| `/careers-admin` | [src/app/(app)/careers-admin/page.tsx](<src/app/(app)/careers-admin/page.tsx>) |
| `/chat` | [src/app/(app)/chat/page.tsx](<src/app/(app)/chat/page.tsx>) |
| `/classes` | [src/app/(app)/classes/page.tsx](<src/app/(app)/classes/page.tsx>) |
| `/content-history` | [src/app/(app)/content-history/page.tsx](<src/app/(app)/content-history/page.tsx>) |
| `/dashboard` | [src/app/(app)/dashboard/page.tsx](<src/app/(app)/dashboard/page.tsx>) |
| `/distance-learning` | [src/app/(app)/distance-learning/page.tsx](<src/app/(app)/distance-learning/page.tsx>) |
| `/exams` | [src/app/(app)/exams/page.tsx](<src/app/(app)/exams/page.tsx>) |
| `/fees` | [src/app/(app)/fees/page.tsx](<src/app/(app)/fees/page.tsx>) |
| `/frontdesk` | [src/app/(app)/frontdesk/page.tsx](<src/app/(app)/frontdesk/page.tsx>) |
| `/help` | [src/app/(app)/help/page.tsx](<src/app/(app)/help/page.tsx>) |
| `/history` | [src/app/(app)/history/page.tsx](<src/app/(app)/history/page.tsx>) |
| `/homework` | [src/app/(app)/homework/page.tsx](<src/app/(app)/homework/page.tsx>) |
| `/hr` | [src/app/(app)/hr/page.tsx](<src/app/(app)/hr/page.tsx>) |
| `/inventory` | [src/app/(app)/inventory/page.tsx](<src/app/(app)/inventory/page.tsx>) |
| `/library` | [src/app/(app)/library/page.tsx](<src/app/(app)/library/page.tsx>) |
| `/messages` | [src/app/(app)/messages/page.tsx](<src/app/(app)/messages/page.tsx>) |
| `/notices` | [src/app/(app)/notices/page.tsx](<src/app/(app)/notices/page.tsx>) |
| `/portal` | [src/app/(app)/portal/page.tsx](<src/app/(app)/portal/page.tsx>) |
| `/programs` | [src/app/(app)/programs/page.tsx](<src/app/(app)/programs/page.tsx>) |
| `/release-history` | [src/app/(app)/release-history/page.tsx](<src/app/(app)/release-history/page.tsx>) |
| `/reports` | [src/app/(app)/reports/page.tsx](<src/app/(app)/reports/page.tsx>) |
| `/roles` | [src/app/(app)/roles/page.tsx](<src/app/(app)/roles/page.tsx>) |
| `/settings` | [src/app/(app)/settings/page.tsx](<src/app/(app)/settings/page.tsx>) |
| `/staff` | [src/app/(app)/staff/page.tsx](<src/app/(app)/staff/page.tsx>) |
| `/starter-content` | [src/app/(app)/starter-content/page.tsx](<src/app/(app)/starter-content/page.tsx>) |
| `/students/[id]` | [src/app/(app)/students/[id]/page.tsx](<src/app/(app)/students/[id]/page.tsx>) |
| `/students` | [src/app/(app)/students/page.tsx](<src/app/(app)/students/page.tsx>) |
| `/subjects` | [src/app/(app)/subjects/page.tsx](<src/app/(app)/subjects/page.tsx>) |
| `/teachers/[id]` | [src/app/(app)/teachers/[id]/page.tsx](<src/app/(app)/teachers/[id]/page.tsx>) |
| `/teachers` | [src/app/(app)/teachers/page.tsx](<src/app/(app)/teachers/page.tsx>) |
| `/timetable` | [src/app/(app)/timetable/page.tsx](<src/app/(app)/timetable/page.tsx>) |
| `/visual-lessons` | [src/app/(app)/visual-lessons/page.tsx](<src/app/(app)/visual-lessons/page.tsx>) |
| `/website` | [src/app/(app)/website/page.tsx](<src/app/(app)/website/page.tsx>) |
| `/admissions/challan` | [src/app/(site)/admissions/challan/page.tsx](<src/app/(site)/admissions/challan/page.tsx>) |
| `/admissions` | [src/app/(site)/admissions/page.tsx](<src/app/(site)/admissions/page.tsx>) |
| `/careers` | [src/app/(site)/careers/page.tsx](<src/app/(site)/careers/page.tsx>) |
| `/contact` | [src/app/(site)/contact/page.tsx](<src/app/(site)/contact/page.tsx>) |
| `/courses` | [src/app/(site)/courses/page.tsx](<src/app/(site)/courses/page.tsx>) |
| `/` | [src/app/(site)/page.tsx](<src/app/(site)/page.tsx>) |
| `/admin` | [src/app/admin/page.tsx](<src/app/admin/page.tsx>) |
| `/challan/[token]` | [src/app/challan/[token]/page.tsx](<src/app/challan/[token]/page.tsx>) |
| `/forgot-password` | [src/app/forgot-password/page.tsx](<src/app/forgot-password/page.tsx>) |
| `/login` | [src/app/login/page.tsx](<src/app/login/page.tsx>) |
| `/print/accounting-statement` | [src/app/print/accounting-statement/page.tsx](<src/app/print/accounting-statement/page.tsx>) |
| `/print/certificate` | [src/app/print/certificate/page.tsx](<src/app/print/certificate/page.tsx>) |
| `/print/date-sheet` | [src/app/print/date-sheet/page.tsx](<src/app/print/date-sheet/page.tsx>) |
| `/print/diploma` | [src/app/print/diploma/page.tsx](<src/app/print/diploma/page.tsx>) |
| `/print/family-ledger` | [src/app/print/family-ledger/page.tsx](<src/app/print/family-ledger/page.tsx>) |
| `/print/fee-challans` | [src/app/print/fee-challans/page.tsx](<src/app/print/fee-challans/page.tsx>) |
| `/print/fee-collections` | [src/app/print/fee-collections/page.tsx](<src/app/print/fee-collections/page.tsx>) |
| `/print/fee-receipt` | [src/app/print/fee-receipt/page.tsx](<src/app/print/fee-receipt/page.tsx>) |
| `/print/final-result` | [src/app/print/final-result/page.tsx](<src/app/print/final-result/page.tsx>) |
| `/print/general-ledger` | [src/app/print/general-ledger/page.tsx](<src/app/print/general-ledger/page.tsx>) |
| `/print/id-cards` | [src/app/print/id-cards/page.tsx](<src/app/print/id-cards/page.tsx>) |
| `/print/ledger` | [src/app/print/ledger/page.tsx](<src/app/print/ledger/page.tsx>) |
| `/print/notice` | [src/app/print/notice/page.tsx](<src/app/print/notice/page.tsx>) |
| `/print/payslip` | [src/app/print/payslip/page.tsx](<src/app/print/payslip/page.tsx>) |
| `/print/result-cards` | [src/app/print/result-cards/page.tsx](<src/app/print/result-cards/page.tsx>) |
| `/print/result-sheet` | [src/app/print/result-sheet/page.tsx](<src/app/print/result-sheet/page.tsx>) |
| `/print/roll-slips` | [src/app/print/roll-slips/page.tsx](<src/app/print/roll-slips/page.tsx>) |
| `/print/stock-ledger` | [src/app/print/stock-ledger/page.tsx](<src/app/print/stock-ledger/page.tsx>) |
| `/print/stock-voucher` | [src/app/print/stock-voucher/page.tsx](<src/app/print/stock-voucher/page.tsx>) |
| `/print/student-ledger` | [src/app/print/student-ledger/page.tsx](<src/app/print/student-ledger/page.tsx>) |
| `/print/tax-certificate` | [src/app/print/tax-certificate/page.tsx](<src/app/print/tax-certificate/page.tsx>) |
| `/print/transcript` | [src/app/print/transcript/page.tsx](<src/app/print/transcript/page.tsx>) |
| `/print/voucher` | [src/app/print/voucher/page.tsx](<src/app/print/voucher/page.tsx>) |
| `/reset-password` | [src/app/reset-password/page.tsx](<src/app/reset-password/page.tsx>) |
| `/setup` | [src/app/setup/page.tsx](<src/app/setup/page.tsx>) |
| `/share/[token]` | [src/app/share/[token]/page.tsx](<src/app/share/[token]/page.tsx>) |

## HTTP routes

| URL | Methods | Delegated handlers, where statically visible | Source |
| --- | --- | --- | --- |
| `/api/academics/artifacts` | GET, POST | Inline or re-export | [src/app/api/academics/artifacts/route.ts](<src/app/api/academics/artifacts/route.ts>) |
| `/api/academics/artifacts/script` | GET, POST | Inline or re-export | [src/app/api/academics/artifacts/script/route.ts](<src/app/api/academics/artifacts/script/route.ts>) |
| `/api/academics` | GET, POST | academicController.act, academicController.list | [src/app/api/academics/route.ts](<src/app/api/academics/route.ts>) |
| `/api/access-roles` | GET, POST | Inline or re-export | [src/app/api/access-roles/route.ts](<src/app/api/access-roles/route.ts>) |
| `/api/access` | POST | authController.grantAccess | [src/app/api/access/route.ts](<src/app/api/access/route.ts>) |
| `/api/accounting/[id]` | DELETE, PUT | accountingController.remove, accountingController.update | [src/app/api/accounting/[id]/route.ts](<src/app/api/accounting/[id]/route.ts>) |
| `/api/accounting/fixed-bills/[id]` | PUT | Inline or re-export | [src/app/api/accounting/fixed-bills/[id]/route.ts](<src/app/api/accounting/fixed-bills/[id]/route.ts>) |
| `/api/accounting/fixed-bills` | GET, POST | Inline or re-export | [src/app/api/accounting/fixed-bills/route.ts](<src/app/api/accounting/fixed-bills/route.ts>) |
| `/api/accounting` | GET, POST | accountingController.create, accountingController.list | [src/app/api/accounting/route.ts](<src/app/api/accounting/route.ts>) |
| `/api/ai/[id]` | DELETE, GET, PUT | aiController.get, aiController.remove, aiController.update | [src/app/api/ai/[id]/route.ts](<src/app/api/ai/[id]/route.ts>) |
| `/api/ai` | GET, POST | aiController.create, aiController.list | [src/app/api/ai/route.ts](<src/app/api/ai/route.ts>) |
| `/api/assistant/analytics` | GET | Inline or re-export | [src/app/api/assistant/analytics/route.ts](<src/app/api/assistant/analytics/route.ts>) |
| `/api/assistant` | GET, POST | assistantController.ask, assistantController.status | [src/app/api/assistant/route.ts](<src/app/api/assistant/route.ts>) |
| `/api/attendance` | GET, POST | attendanceController.list, attendanceController.save | [src/app/api/attendance/route.ts](<src/app/api/attendance/route.ts>) |
| `/api/auth/forgot` | POST | passwordController.forgot | [src/app/api/auth/forgot/route.ts](<src/app/api/auth/forgot/route.ts>) |
| `/api/auth/login` | POST, PUT | authController.login, authController.setup | [src/app/api/auth/login/route.ts](<src/app/api/auth/login/route.ts>) |
| `/api/auth/logout` | POST | authController.logout | [src/app/api/auth/logout/route.ts](<src/app/api/auth/logout/route.ts>) |
| `/api/auth/me` | GET | authController.me | [src/app/api/auth/me/route.ts](<src/app/api/auth/me/route.ts>) |
| `/api/auth/password` | POST | passwordController.change | [src/app/api/auth/password/route.ts](<src/app/api/auth/password/route.ts>) |
| `/api/auth/register` | POST | authController.signupStudent | [src/app/api/auth/register/route.ts](<src/app/api/auth/register/route.ts>) |
| `/api/auth/reset` | GET, POST | passwordController.check, passwordController.reset | [src/app/api/auth/reset/route.ts](<src/app/api/auth/reset/route.ts>) |
| `/api/campus/[id]` | DELETE, PUT | campusController.remove, campusController.update | [src/app/api/campus/[id]/route.ts](<src/app/api/campus/[id]/route.ts>) |
| `/api/campus` | GET, POST | campusController.create, campusController.list | [src/app/api/campus/route.ts](<src/app/api/campus/route.ts>) |
| `/api/chat/[id]` | PUT | chatController.staffStatus | [src/app/api/chat/[id]/route.ts](<src/app/api/chat/[id]/route.ts>) |
| `/api/chat` | GET, POST | chatController.staffGet, chatController.staffReply | [src/app/api/chat/route.ts](<src/app/api/chat/route.ts>) |
| `/api/classes/[id]/history` | GET | classController.history | [src/app/api/classes/[id]/history/route.ts](<src/app/api/classes/[id]/history/route.ts>) |
| `/api/classes/[id]` | DELETE, GET, PUT | classController.get, classController.remove, classController.update | [src/app/api/classes/[id]/route.ts](<src/app/api/classes/[id]/route.ts>) |
| `/api/classes` | GET, POST | classController.create, classController.list | [src/app/api/classes/route.ts](<src/app/api/classes/route.ts>) |
| `/api/dashboard` | GET | dashboardController.overview | [src/app/api/dashboard/route.ts](<src/app/api/dashboard/route.ts>) |
| `/api/documents/send` | POST | documentSendController.send | [src/app/api/documents/send/route.ts](<src/app/api/documents/send/route.ts>) |
| `/api/duplicates/check` | POST | partyController.checkDuplicate | [src/app/api/duplicates/check/route.ts](<src/app/api/duplicates/check/route.ts>) |
| `/api/elearning/[id]` | DELETE, GET, PUT | elearningController.getDiploma, elearningController.remove, elearningController.update | [src/app/api/elearning/[id]/route.ts](<src/app/api/elearning/[id]/route.ts>) |
| `/api/elearning/mastery` | GET | masteryController.get | [src/app/api/elearning/mastery/route.ts](<src/app/api/elearning/mastery/route.ts>) |
| `/api/elearning` | GET, POST | elearningController.create, elearningController.list | [src/app/api/elearning/route.ts](<src/app/api/elearning/route.ts>) |
| `/api/exams/[id]/history` | GET | examController.history | [src/app/api/exams/[id]/history/route.ts](<src/app/api/exams/[id]/history/route.ts>) |
| `/api/exams/[id]` | DELETE, PUT | examController.remove, examController.update | [src/app/api/exams/[id]/route.ts](<src/app/api/exams/[id]/route.ts>) |
| `/api/exams/center/classes` | GET | examCenterController.classes | [src/app/api/exams/center/classes/route.ts](<src/app/api/exams/center/classes/route.ts>) |
| `/api/exams/center/corrections` | GET, PUT | examCenterController.corrections, examCenterController.finalise | [src/app/api/exams/center/corrections/route.ts](<src/app/api/exams/center/corrections/route.ts>) |
| `/api/exams/center/datesheets/history` | GET | examCenterController.dateSheetHistory | [src/app/api/exams/center/datesheets/history/route.ts](<src/app/api/exams/center/datesheets/history/route.ts>) |
| `/api/exams/center/datesheets` | POST | examCenterController.saveDateSheets | [src/app/api/exams/center/datesheets/route.ts](<src/app/api/exams/center/datesheets/route.ts>) |
| `/api/exams/center/final` | GET | examCenterController.finalResult | [src/app/api/exams/center/final/route.ts](<src/app/api/exams/center/final/route.ts>) |
| `/api/exams/center/marks/components` | PUT | examCenterController.savePaperHeads | [src/app/api/exams/center/marks/components/route.ts](<src/app/api/exams/center/marks/components/route.ts>) |
| `/api/exams/center/marks` | GET, PUT | examCenterController.marksSheet, examCenterController.saveMarks | [src/app/api/exams/center/marks/route.ts](<src/app/api/exams/center/marks/route.ts>) |
| `/api/exams/center/marks/student` | GET, PUT | examCenterController.saveStudentMarks, examCenterController.studentSheet | [src/app/api/exams/center/marks/student/route.ts](<src/app/api/exams/center/marks/student/route.ts>) |
| `/api/exams/center/overview` | GET | examCenterController.overview | [src/app/api/exams/center/overview/route.ts](<src/app/api/exams/center/overview/route.ts>) |
| `/api/exams/center/plan` | POST | examCenterController.plan | [src/app/api/exams/center/plan/route.ts](<src/app/api/exams/center/plan/route.ts>) |
| `/api/exams/center/register` | GET | examCenterController.resultRegister | [src/app/api/exams/center/register/route.ts](<src/app/api/exams/center/register/route.ts>) |
| `/api/exams/center/results` | GET | examCenterController.results | [src/app/api/exams/center/results/route.ts](<src/app/api/exams/center/results/route.ts>) |
| `/api/exams/center/roll-numbers` | POST | examCenterController.rollNumbers | [src/app/api/exams/center/roll-numbers/route.ts](<src/app/api/exams/center/roll-numbers/route.ts>) |
| `/api/exams/center/slips` | GET | examCenterController.slips | [src/app/api/exams/center/slips/route.ts](<src/app/api/exams/center/slips/route.ts>) |
| `/api/exams/marksheet` | GET, POST | examController.getMarksheet, examController.saveMarksheet | [src/app/api/exams/marksheet/route.ts](<src/app/api/exams/marksheet/route.ts>) |
| `/api/exams` | GET, POST | examController.create, examController.list | [src/app/api/exams/route.ts](<src/app/api/exams/route.ts>) |
| `/api/exams/schedules/[id]` | DELETE, PUT | examWorkflowController.removeSchedule, examWorkflowController.updateSchedule | [src/app/api/exams/schedules/[id]/route.ts](<src/app/api/exams/schedules/[id]/route.ts>) |
| `/api/exams/schedules` | GET, POST | examWorkflowController.createSchedule, examWorkflowController.listSchedules | [src/app/api/exams/schedules/route.ts](<src/app/api/exams/schedules/route.ts>) |
| `/api/exams/terms/[id]` | DELETE, PUT | examWorkflowController.removeTerm, examWorkflowController.updateTerm | [src/app/api/exams/terms/[id]/route.ts](<src/app/api/exams/terms/[id]/route.ts>) |
| `/api/exams/terms` | GET, POST | examWorkflowController.createTerm, examWorkflowController.listTerms | [src/app/api/exams/terms/route.ts](<src/app/api/exams/terms/route.ts>) |
| `/api/exams/types/[id]` | DELETE, PUT | examWorkflowController.removeType, examWorkflowController.updateType | [src/app/api/exams/types/[id]/route.ts](<src/app/api/exams/types/[id]/route.ts>) |
| `/api/exams/types` | GET, POST | examWorkflowController.createType, examWorkflowController.listTypes | [src/app/api/exams/types/route.ts](<src/app/api/exams/types/route.ts>) |
| `/api/fees/[id]/collect` | POST | feeBillingController.collect | [src/app/api/fees/[id]/collect/route.ts](<src/app/api/fees/[id]/collect/route.ts>) |
| `/api/fees/[id]/receipt` | GET | feeBillingController.receipt | [src/app/api/fees/[id]/receipt/route.ts](<src/app/api/fees/[id]/receipt/route.ts>) |
| `/api/fees/[id]` | DELETE, PUT | feeController.remove, feeController.update | [src/app/api/fees/[id]/route.ts](<src/app/api/fees/[id]/route.ts>) |
| `/api/fees/[id]/sync-ledger` | POST | feeBillingController.syncLedger | [src/app/api/fees/[id]/sync-ledger/route.ts](<src/app/api/fees/[id]/sync-ledger/route.ts>) |
| `/api/fees/challans` | GET | feeBillingController.challans | [src/app/api/fees/challans/route.ts](<src/app/api/fees/challans/route.ts>) |
| `/api/fees/collections` | GET | feeBillingController.collections | [src/app/api/fees/collections/route.ts](<src/app/api/fees/collections/route.ts>) |
| `/api/fees/defaulters` | GET | feeBillingController.defaulters | [src/app/api/fees/defaulters/route.ts](<src/app/api/fees/defaulters/route.ts>) |
| `/api/fees/family` | GET, POST | familyFeeController.collect, familyFeeController.get | [src/app/api/fees/family/route.ts](<src/app/api/fees/family/route.ts>) |
| `/api/fees/generate-month` | GET, POST | feeBillingController.generateMonth, feeBillingController.monthlyRunHistory | [src/app/api/fees/generate-month/route.ts](<src/app/api/fees/generate-month/route.ts>) |
| `/api/fees` | GET, POST | feeController.create, feeController.list | [src/app/api/fees/route.ts](<src/app/api/fees/route.ts>) |
| `/api/fees/structure` | GET, PUT | feeBillingController.saveStructure, feeBillingController.structure | [src/app/api/fees/structure/route.ts](<src/app/api/fees/structure/route.ts>) |
| `/api/frontdesk/[id]` | DELETE, PUT | frontDeskController.remove, frontDeskController.update | [src/app/api/frontdesk/[id]/route.ts](<src/app/api/frontdesk/[id]/route.ts>) |
| `/api/frontdesk` | GET, POST | frontDeskController.create, frontDeskController.list | [src/app/api/frontdesk/route.ts](<src/app/api/frontdesk/route.ts>) |
| `/api/history` | GET | Inline or re-export | [src/app/api/history/route.ts](<src/app/api/history/route.ts>) |
| `/api/homework/[id]` | DELETE, PUT | homeworkController.remove, homeworkController.update | [src/app/api/homework/[id]/route.ts](<src/app/api/homework/[id]/route.ts>) |
| `/api/homework/[id]/submissions` | GET, POST | homeworkController.submissions, homeworkController.submit | [src/app/api/homework/[id]/submissions/route.ts](<src/app/api/homework/[id]/submissions/route.ts>) |
| `/api/homework` | GET, POST | homeworkController.create, homeworkController.list | [src/app/api/homework/route.ts](<src/app/api/homework/route.ts>) |
| `/api/homework/submissions/[submissionId]` | PUT | homeworkController.gradeSubmission | [src/app/api/homework/submissions/[submissionId]/route.ts](<src/app/api/homework/submissions/[submissionId]/route.ts>) |
| `/api/hr/leave/[id]` | DELETE, PUT | hrController.removeLeave, hrController.updateLeave | [src/app/api/hr/leave/[id]/route.ts](<src/app/api/hr/leave/[id]/route.ts>) |
| `/api/hr/payslips/[id]` | DELETE, GET, PUT | hrController.payslipPrint, hrController.removePayslip, hrController.updatePayslip | [src/app/api/hr/payslips/[id]/route.ts](<src/app/api/hr/payslips/[id]/route.ts>) |
| `/api/hr/payslips/generate` | GET, POST, PUT | hrController.generatePayroll, hrController.payrollAutomation, hrController.savePayrollAutomation | [src/app/api/hr/payslips/generate/route.ts](<src/app/api/hr/payslips/generate/route.ts>) |
| `/api/hr/payslips` | POST | hrController.createPayslip | [src/app/api/hr/payslips/route.ts](<src/app/api/hr/payslips/route.ts>) |
| `/api/hr` | GET, POST | hrController.createLeave, hrController.overview | [src/app/api/hr/route.ts](<src/app/api/hr/route.ts>) |
| `/api/hr/salary-tax` | GET, PUT | teacherProfileController.saveTaxConfig, teacherProfileController.taxConfig | [src/app/api/hr/salary-tax/route.ts](<src/app/api/hr/salary-tax/route.ts>) |
| `/api/inventory/[id]` | DELETE, PUT | inventoryController.remove, inventoryController.update | [src/app/api/inventory/[id]/route.ts](<src/app/api/inventory/[id]/route.ts>) |
| `/api/inventory` | GET, POST | inventoryController.create, inventoryController.list | [src/app/api/inventory/route.ts](<src/app/api/inventory/route.ts>) |
| `/api/learning/starter-pack` | POST | Inline or re-export | [src/app/api/learning/starter-pack/route.ts](<src/app/api/learning/starter-pack/route.ts>) |
| `/api/learning/topics` | GET, POST | Inline or re-export | [src/app/api/learning/topics/route.ts](<src/app/api/learning/topics/route.ts>) |
| `/api/learning/visual-lessons` | GET, POST | Inline or re-export | [src/app/api/learning/visual-lessons/route.ts](<src/app/api/learning/visual-lessons/route.ts>) |
| `/api/library/books/[id]` | DELETE, GET, PUT | Inline or re-export | [src/app/api/library/books/[id]/route.ts](<src/app/api/library/books/[id]/route.ts>) |
| `/api/library/books` | GET, POST | Inline or re-export | [src/app/api/library/books/route.ts](<src/app/api/library/books/route.ts>) |
| `/api/library/loans/[id]` | PUT | Inline or re-export | [src/app/api/library/loans/[id]/route.ts](<src/app/api/library/loans/[id]/route.ts>) |
| `/api/library/loans` | GET, POST | Inline or re-export | [src/app/api/library/loans/route.ts](<src/app/api/library/loans/route.ts>) |
| `/api/messages/attachment` | POST | Inline or re-export | [src/app/api/messages/attachment/route.ts](<src/app/api/messages/attachment/route.ts>) |
| `/api/messages` | GET, POST, PUT | messagingController.get, messagingController.post, messagingController.saveConfig | [src/app/api/messages/route.ts](<src/app/api/messages/route.ts>) |
| `/api/notices/[id]` | DELETE, GET, PATCH | noticeController.get, noticeController.remove, noticeController.update | [src/app/api/notices/[id]/route.ts](<src/app/api/notices/[id]/route.ts>) |
| `/api/notices` | GET, POST | noticeController.create, noticeController.list | [src/app/api/notices/route.ts](<src/app/api/notices/route.ts>) |
| `/api/numbers` | GET | Inline or re-export | [src/app/api/numbers/route.ts](<src/app/api/numbers/route.ts>) |
| `/api/parties` | GET, POST, PUT | partyController.create, partyController.list, partyController.match | [src/app/api/parties/route.ts](<src/app/api/parties/route.ts>) |
| `/api/platform/[id]` | PUT | platformController.update | [src/app/api/platform/[id]/route.ts](<src/app/api/platform/[id]/route.ts>) |
| `/api/platform` | GET, POST | platformController.create, platformController.list | [src/app/api/platform/route.ts](<src/app/api/platform/route.ts>) |
| `/api/portal/children` | GET | portalController.children | [src/app/api/portal/children/route.ts](<src/app/api/portal/children/route.ts>) |
| `/api/portal/learning/progress` | POST | Inline or re-export | [src/app/api/portal/learning/progress/route.ts](<src/app/api/portal/learning/progress/route.ts>) |
| `/api/portal/learning` | GET | Inline or re-export | [src/app/api/portal/learning/route.ts](<src/app/api/portal/learning/route.ts>) |
| `/api/portal/papers` | GET, POST | Inline or re-export | [src/app/api/portal/papers/route.ts](<src/app/api/portal/papers/route.ts>) |
| `/api/portal/weekly-summary` | GET | masteryController.weekly | [src/app/api/portal/weekly-summary/route.ts](<src/app/api/portal/weekly-summary/route.ts>) |
| `/api/programs` | GET, POST | programController.list, programController.save | [src/app/api/programs/route.ts](<src/app/api/programs/route.ts>) |
| `/api/public/challan` | GET | feeBillingController.publicChallan | [src/app/api/public/challan/route.ts](<src/app/api/public/challan/route.ts>) |
| `/api/public/chat` | GET, POST | chatController.publicGet, chatController.publicPost | [src/app/api/public/chat/route.ts](<src/app/api/public/chat/route.ts>) |
| `/api/public/doc` | GET | examCenterController.publicDoc | [src/app/api/public/doc/route.ts](<src/app/api/public/doc/route.ts>) |
| `/api/public/message-attachment/[token]` | GET | Inline or re-export | [src/app/api/public/message-attachment/[token]/route.ts](<src/app/api/public/message-attachment/[token]/route.ts>) |
| `/api/public/photo` | GET | examCenterController.publicPhoto | [src/app/api/public/photo/route.ts](<src/app/api/public/photo/route.ts>) |
| `/api/public/school-health` | GET | Inline or re-export | [src/app/api/public/school-health/route.ts](<src/app/api/public/school-health/route.ts>) |
| `/api/reports` | GET | reportsController.run | [src/app/api/reports/route.ts](<src/app/api/reports/route.ts>) |
| `/api/sessions/[id]` | DELETE, PUT | sessionController.remove, sessionController.update | [src/app/api/sessions/[id]/route.ts](<src/app/api/sessions/[id]/route.ts>) |
| `/api/sessions` | GET, POST | sessionController.create, sessionController.list | [src/app/api/sessions/route.ts](<src/app/api/sessions/route.ts>) |
| `/api/settings/backup` | GET | schoolProfileController.backup | [src/app/api/settings/backup/route.ts](<src/app/api/settings/backup/route.ts>) |
| `/api/settings/backups` | GET, POST, PUT | Inline or re-export | [src/app/api/settings/backups/route.ts](<src/app/api/settings/backups/route.ts>) |
| `/api/settings/logo` | DELETE, GET, PUT | schoolProfileController.getLogo, schoolProfileController.removeLogo, schoolProfileController.uploadLogo | [src/app/api/settings/logo/route.ts](<src/app/api/settings/logo/route.ts>) |
| `/api/settings/network` | GET | schoolProfileController.network | [src/app/api/settings/network/route.ts](<src/app/api/settings/network/route.ts>) |
| `/api/settings/options` | POST | settingsController.addOption | [src/app/api/settings/options/route.ts](<src/app/api/settings/options/route.ts>) |
| `/api/settings/releases` | GET | Inline or re-export | [src/app/api/settings/releases/route.ts](<src/app/api/settings/releases/route.ts>) |
| `/api/settings/reset` | GET, POST | resetController.preview, resetController.run | [src/app/api/settings/reset/route.ts](<src/app/api/settings/reset/route.ts>) |
| `/api/settings` | GET, PUT | settingsController.get, settingsController.update | [src/app/api/settings/route.ts](<src/app/api/settings/route.ts>) |
| `/api/settings/sample` | DELETE, GET, POST | resetController.sampleLoad, resetController.sampleRemove, resetController.sampleStatus | [src/app/api/settings/sample/route.ts](<src/app/api/settings/sample/route.ts>) |
| `/api/settings/signature` | DELETE, GET, PUT | Inline or re-export | [src/app/api/settings/signature/route.ts](<src/app/api/settings/signature/route.ts>) |
| `/api/settings/software-updates` | GET, POST, PUT | Inline or re-export | [src/app/api/settings/software-updates/route.ts](<src/app/api/settings/software-updates/route.ts>) |
| `/api/site/admission-quote` | GET | Inline or re-export | [src/app/api/site/admission-quote/route.ts](<src/app/api/site/admission-quote/route.ts>) |
| `/api/site/admissions/[id]/complete-enrollment` | POST | Inline or re-export | [src/app/api/site/admissions/[id]/complete-enrollment/route.ts](<src/app/api/site/admissions/[id]/complete-enrollment/route.ts>) |
| `/api/site/admissions/[id]/photo` | GET | Inline or re-export | [src/app/api/site/admissions/[id]/photo/route.ts](<src/app/api/site/admissions/[id]/photo/route.ts>) |
| `/api/site/admissions/[id]` | DELETE, PUT | siteController.removeAdmission, siteController.updateAdmission | [src/app/api/site/admissions/[id]/route.ts](<src/app/api/site/admissions/[id]/route.ts>) |
| `/api/site/admissions` | GET, POST | siteController.apply, siteController.listAdmissions | [src/app/api/site/admissions/route.ts](<src/app/api/site/admissions/route.ts>) |
| `/api/site/applicant/office` | GET, POST | Inline or re-export | [src/app/api/site/applicant/office/route.ts](<src/app/api/site/applicant/office/route.ts>) |
| `/api/site/applicant` | GET, POST | Inline or re-export | [src/app/api/site/applicant/route.ts](<src/app/api/site/applicant/route.ts>) |
| `/api/site/careers/admin` | GET, POST | Inline or re-export | [src/app/api/site/careers/admin/route.ts](<src/app/api/site/careers/admin/route.ts>) |
| `/api/site/careers` | GET, POST | Inline or re-export | [src/app/api/site/careers/route.ts](<src/app/api/site/careers/route.ts>) |
| `/api/site/my-admission` | GET | siteController.ownAdmission | [src/app/api/site/my-admission/route.ts](<src/app/api/site/my-admission/route.ts>) |
| `/api/site` | GET, PUT | siteController.publicData, siteController.updateContent | [src/app/api/site/route.ts](<src/app/api/site/route.ts>) |
| `/api/staff/[id]/photo` | DELETE, GET, PUT | staffPhotoController.get, staffPhotoController.put, staffPhotoController.remove | [src/app/api/staff/[id]/photo/route.ts](<src/app/api/staff/[id]/photo/route.ts>) |
| `/api/staff/[id]` | DELETE, PUT | staffController.remove, staffController.update | [src/app/api/staff/[id]/route.ts](<src/app/api/staff/[id]/route.ts>) |
| `/api/staff/id-cards` | GET | studentDocsController.staffIdCards | [src/app/api/staff/id-cards/route.ts](<src/app/api/staff/id-cards/route.ts>) |
| `/api/staff` | GET, POST | staffController.create, staffController.list | [src/app/api/staff/route.ts](<src/app/api/staff/route.ts>) |
| `/api/student-leaves/[id]` | PATCH | Inline or re-export | [src/app/api/student-leaves/[id]/route.ts](<src/app/api/student-leaves/[id]/route.ts>) |
| `/api/student-leaves` | GET, POST | Inline or re-export | [src/app/api/student-leaves/route.ts](<src/app/api/student-leaves/route.ts>) |
| `/api/students/[id]/attendance` | POST | studentProfileController.markAttendance | [src/app/api/students/[id]/attendance/route.ts](<src/app/api/students/[id]/attendance/route.ts>) |
| `/api/students/[id]/certificate` | GET | studentDocsController.certificate | [src/app/api/students/[id]/certificate/route.ts](<src/app/api/students/[id]/certificate/route.ts>) |
| `/api/students/[id]/history` | GET | studentController.history | [src/app/api/students/[id]/history/route.ts](<src/app/api/students/[id]/history/route.ts>) |
| `/api/students/[id]/impact` | GET | studentController.impact | [src/app/api/students/[id]/impact/route.ts](<src/app/api/students/[id]/impact/route.ts>) |
| `/api/students/[id]/notes` | DELETE, POST | studentProfileController.addNote, studentProfileController.removeNote | [src/app/api/students/[id]/notes/route.ts](<src/app/api/students/[id]/notes/route.ts>) |
| `/api/students/[id]/photo` | DELETE, GET, PUT | studentPhotoController.get, studentPhotoController.put, studentPhotoController.remove | [src/app/api/students/[id]/photo/route.ts](<src/app/api/students/[id]/photo/route.ts>) |
| `/api/students/[id]/profile` | GET | studentProfileController.get | [src/app/api/students/[id]/profile/route.ts](<src/app/api/students/[id]/profile/route.ts>) |
| `/api/students/[id]` | DELETE, GET, PATCH, PUT | studentController.get, studentController.remove, studentController.update | [src/app/api/students/[id]/route.ts](<src/app/api/students/[id]/route.ts>) |
| `/api/students/[id]/semester` | DELETE, GET, POST | Inline or re-export | [src/app/api/students/[id]/semester/route.ts](<src/app/api/students/[id]/semester/route.ts>) |
| `/api/students/id-cards` | GET | studentDocsController.idCards | [src/app/api/students/id-cards/route.ts](<src/app/api/students/id-cards/route.ts>) |
| `/api/students/import` | GET, POST | studentImportController.template, studentImportController.upload | [src/app/api/students/import/route.ts](<src/app/api/students/import/route.ts>) |
| `/api/students` | GET, POST | studentController.create, studentController.list | [src/app/api/students/route.ts](<src/app/api/students/route.ts>) |
| `/api/subjects/[id]` | DELETE, POST, PUT | subjectController.action, subjectController.remove, subjectController.update | [src/app/api/subjects/[id]/route.ts](<src/app/api/subjects/[id]/route.ts>) |
| `/api/subjects` | GET, POST | subjectController.create, subjectController.list | [src/app/api/subjects/route.ts](<src/app/api/subjects/route.ts>) |
| `/api/taxes/[id]` | DELETE, PUT | taxController.remove, taxController.update | [src/app/api/taxes/[id]/route.ts](<src/app/api/taxes/[id]/route.ts>) |
| `/api/taxes` | GET, POST | taxController.create, taxController.list | [src/app/api/taxes/route.ts](<src/app/api/taxes/route.ts>) |
| `/api/teachers/[id]/impact` | GET | teacherController.impact | [src/app/api/teachers/[id]/impact/route.ts](<src/app/api/teachers/[id]/impact/route.ts>) |
| `/api/teachers/[id]/photo` | DELETE, GET, PUT | teacherPhotoController.get, teacherPhotoController.put, teacherPhotoController.remove | [src/app/api/teachers/[id]/photo/route.ts](<src/app/api/teachers/[id]/photo/route.ts>) |
| `/api/teachers/[id]/profile` | GET, PUT | teacherProfileController.get, teacherProfileController.updateSelf | [src/app/api/teachers/[id]/profile/route.ts](<src/app/api/teachers/[id]/profile/route.ts>) |
| `/api/teachers/[id]` | DELETE, GET, PUT | teacherController.get, teacherController.remove, teacherController.update | [src/app/api/teachers/[id]/route.ts](<src/app/api/teachers/[id]/route.ts>) |
| `/api/teachers/[id]/tax-certificate` | GET | teacherProfileController.taxCertificate | [src/app/api/teachers/[id]/tax-certificate/route.ts](<src/app/api/teachers/[id]/tax-certificate/route.ts>) |
| `/api/teachers` | GET, POST | teacherController.create, teacherController.list | [src/app/api/teachers/route.ts](<src/app/api/teachers/route.ts>) |
| `/api/timetable/[classId]` | GET, PUT | Inline or re-export | [src/app/api/timetable/[classId]/route.ts](<src/app/api/timetable/[classId]/route.ts>) |
| `/api/timetable` | GET, POST | Inline or re-export | [src/app/api/timetable/route.ts](<src/app/api/timetable/route.ts>) |
| `/api/uploads/files/[...path]` | GET | Inline or re-export | [src/app/api/uploads/files/[...path]/route.ts](<src/app/api/uploads/files/[...path]/route.ts>) |
| `/api/uploads/lecture` | POST | Inline or re-export | [src/app/api/uploads/lecture/route.ts](<src/app/api/uploads/lecture/route.ts>) |
| `/api/users/password-reset` | GET, POST | passwordController.logins, passwordController.sendLink | [src/app/api/users/password-reset/route.ts](<src/app/api/users/password-reset/route.ts>) |
| `/manifest.webmanifest` | GET | Inline or re-export | [src/app/manifest.webmanifest/route.ts](<src/app/manifest.webmanifest/route.ts>) |

## Route layouts and scaffolding

- [src/app/(app)/layout.tsx](<src/app/(app)/layout.tsx>)
- [src/app/(site)/layout.tsx](<src/app/(site)/layout.tsx>)
- [src/app/layout.tsx](<src/app/layout.tsx>)
- [src/app/print/layout.tsx](<src/app/print/layout.tsx>)

## Data models and direct references

| Schema file | Literal model registrations | References used in the file |
| --- | --- | --- |
| [src/backend/models/AcademicArtifact.ts](<src/backend/models/AcademicArtifact.ts>) | AcademicArtifact | — |
| [src/backend/models/AcademicFoundation.ts](<src/backend/models/AcademicFoundation.ts>) | Campus, Guardian, StudentDocument, StudentEnrollment, StudentGuardian | [AcademicSession](<src/backend/models/AcademicSession.ts>), [Campus](<src/backend/models/AcademicFoundation.ts>), [Class](<src/backend/models/Class.ts>), [Guardian](<src/backend/models/AcademicFoundation.ts>), [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/AcademicProgram.ts](<src/backend/models/AcademicProgram.ts>) | AcademicProgram | — |
| [src/backend/models/AcademicSession.ts](<src/backend/models/AcademicSession.ts>) | AcademicSession | [AcademicSession](<src/backend/models/AcademicSession.ts>) |
| [src/backend/models/AccessRole.ts](<src/backend/models/AccessRole.ts>) | AccessRole | — |
| [src/backend/models/Accounting.ts](<src/backend/models/Accounting.ts>) | Account, AccountingCounter, Budget, FixedBillDraft, Voucher | [User](<src/backend/models/User.ts>), [Voucher](<src/backend/models/Accounting.ts>) |
| [src/backend/models/AdmissionApplicant.ts](<src/backend/models/AdmissionApplicant.ts>) | AdmissionApplicant | — |
| [src/backend/models/AiModels.ts](<src/backend/models/AiModels.ts>) | AiAuditLog, AiCorrection, AiDocument, AiTransaction, Customer, StockLedger, Supplier, Tax, Warehouse, WhatsAppMessage, WhatsAppUser | [AiDocument](<src/backend/models/AiModels.ts>), [AiTransaction](<src/backend/models/AiModels.ts>), [InventoryItem](<src/backend/models/Inventory.ts>), [User](<src/backend/models/User.ts>), [Voucher](<src/backend/models/Accounting.ts>), [Warehouse](<src/backend/models/AiModels.ts>) |
| [src/backend/models/Attendance.ts](<src/backend/models/Attendance.ts>) | Attendance | [Class](<src/backend/models/Class.ts>), [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/CampusModules.ts](<src/backend/models/CampusModules.ts>) | AiJob, Asset, CafeItem, CafeSale, HostelAllocation, HostelRoom, LibraryBook, LibraryLoan, ManagedDocument, MedicalVisit, TimetableSlot, TransportRider, TransportVehicle | [CafeItem](<src/backend/models/CampusModules.ts>), [Class](<src/backend/models/Class.ts>), [HostelRoom](<src/backend/models/CampusModules.ts>), [LibraryBook](<src/backend/models/CampusModules.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>), [TransportVehicle](<src/backend/models/CampusModules.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Chat.ts](<src/backend/models/Chat.ts>) | AssistantAction, AssistantChat, AssistantConversation, AssistantLog, AssistantMemory, ChatThread, KnowledgeChunk, KnowledgeDoc | [Class](<src/backend/models/Class.ts>), [KnowledgeDoc](<src/backend/models/Chat.ts>), [Subject](<src/backend/models/Subject.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Class.ts](<src/backend/models/Class.ts>) | Class | [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>) |
| [src/backend/models/ELearning.ts](<src/backend/models/ELearning.ts>) | ContentPackRelease, Course, CourseProgress, Diploma, Enrollment, Lecture, Material, Program, ProgramAward, Question, Quiz, QuizAttempt, Syllabus, VisualLesson | [Class](<src/backend/models/Class.ts>), [Course](<src/backend/models/ELearning.ts>), [Enrollment](<src/backend/models/ELearning.ts>), [Homework](<src/backend/models/Homework.ts>), [Lecture](<src/backend/models/ELearning.ts>), [Material](<src/backend/models/ELearning.ts>), [Program](<src/backend/models/ELearning.ts>), [Quiz](<src/backend/models/ELearning.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Exam.ts](<src/backend/models/Exam.ts>) | Exam | [Class](<src/backend/models/Class.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>) |
| [src/backend/models/ExamWorkflow.ts](<src/backend/models/ExamWorkflow.ts>) | ExamMark, ExamSchedule, ExamTerm, ExamTypeMaster | [Class](<src/backend/models/Class.ts>), [ExamSchedule](<src/backend/models/ExamWorkflow.ts>), [ExamTerm](<src/backend/models/ExamWorkflow.ts>), [ExamTypeMaster](<src/backend/models/ExamWorkflow.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Fee.ts](<src/backend/models/Fee.ts>) | Fee | [Admission](<src/backend/models/Site.ts>), [Student](<src/backend/models/Student.ts>) |
| [src/backend/models/FeeFoundation.ts](<src/backend/models/FeeFoundation.ts>) | FeeHead, FeeInvoice, FeeInvoiceLine, FeePaymentAllocation, FeeReceipt, StudentConcession | [AcademicSession](<src/backend/models/AcademicSession.ts>), [Campus](<src/backend/models/AcademicFoundation.ts>), [Fee](<src/backend/models/Fee.ts>), [FeeHead](<src/backend/models/FeeFoundation.ts>), [FeeInvoice](<src/backend/models/FeeFoundation.ts>), [FeeReceipt](<src/backend/models/FeeFoundation.ts>), [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>), [Voucher](<src/backend/models/Accounting.ts>) |
| [src/backend/models/FrontDesk.ts](<src/backend/models/FrontDesk.ts>) | Inquiry, Visitor | — |
| [src/backend/models/Homework.ts](<src/backend/models/Homework.ts>) | Homework, HomeworkSubmission | [Class](<src/backend/models/Class.ts>), [Course](<src/backend/models/ELearning.ts>), [Homework](<src/backend/models/Homework.ts>), [Lecture](<src/backend/models/ELearning.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/HR.ts](<src/backend/models/HR.ts>) | LeaveRequest, Payslip | [User](<src/backend/models/User.ts>) |
| [src/backend/models/index.ts](<src/backend/models/index.ts>) | Schema or helpers | — |
| [src/backend/models/Inventory.ts](<src/backend/models/Inventory.ts>) | InventoryItem, StockVoucher | [InventoryItem](<src/backend/models/Inventory.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/LearningProgress.ts](<src/backend/models/LearningProgress.ts>) | LearningProgress | [Class](<src/backend/models/Class.ts>), [KnowledgeDoc](<src/backend/models/Chat.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>) |
| [src/backend/models/Ledger.ts](<src/backend/models/Ledger.ts>) | LedgerEntry | [User](<src/backend/models/User.ts>) |
| [src/backend/models/MessageAttachment.ts](<src/backend/models/MessageAttachment.ts>) | MessageAttachment | — |
| [src/backend/models/Messaging.ts](<src/backend/models/Messaging.ts>) | MessageLog | [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Notice.ts](<src/backend/models/Notice.ts>) | Notice | [Class](<src/backend/models/Class.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/PasswordReset.ts](<src/backend/models/PasswordReset.ts>) | PasswordReset | [User](<src/backend/models/User.ts>) |
| [src/backend/models/Platform.ts](<src/backend/models/Platform.ts>) | AuditEvent, CustomField, Institution, WorkflowDefinition, WorkflowInstance | [User](<src/backend/models/User.ts>) |
| [src/backend/models/SampleData.ts](<src/backend/models/SampleData.ts>) | SampleData | [Class](<src/backend/models/Class.ts>), [ExamTerm](<src/backend/models/ExamWorkflow.ts>), [Student](<src/backend/models/Student.ts>), [Teacher](<src/backend/models/Teacher.ts>) |
| [src/backend/models/SemesterRegistration.ts](<src/backend/models/SemesterRegistration.ts>) | SemesterRegistration | [Fee](<src/backend/models/Fee.ts>), [Student](<src/backend/models/Student.ts>), [Subject](<src/backend/models/Subject.ts>) |
| [src/backend/models/Settings.ts](<src/backend/models/Settings.ts>) | Settings | — |
| [src/backend/models/SetupRevision.ts](<src/backend/models/SetupRevision.ts>) | Schema or helpers | — |
| [src/backend/models/Site.ts](<src/backend/models/Site.ts>) | Admission, CareerApplication, CareerJob, SiteContent | [AdmissionApplicant](<src/backend/models/AdmissionApplicant.ts>), [CareerJob](<src/backend/models/Site.ts>), [Course](<src/backend/models/ELearning.ts>), [Fee](<src/backend/models/Fee.ts>), [Student](<src/backend/models/Student.ts>) |
| [src/backend/models/Staff.ts](<src/backend/models/Staff.ts>) | Staff | [User](<src/backend/models/User.ts>) |
| [src/backend/models/Student.ts](<src/backend/models/Student.ts>) | Student | [Admission](<src/backend/models/Site.ts>), [Class](<src/backend/models/Class.ts>), [Teacher](<src/backend/models/Teacher.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/StudentLeave.ts](<src/backend/models/StudentLeave.ts>) | StudentLeaveRequest | [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/StudentNote.ts](<src/backend/models/StudentNote.ts>) | StudentNote | [Student](<src/backend/models/Student.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Subject.ts](<src/backend/models/Subject.ts>) | Subject | — |
| [src/backend/models/Teacher.ts](<src/backend/models/Teacher.ts>) | Teacher | [Class](<src/backend/models/Class.ts>), [Subject](<src/backend/models/Subject.ts>), [User](<src/backend/models/User.ts>) |
| [src/backend/models/Timetable.ts](<src/backend/models/Timetable.ts>) | Timetable | [Class](<src/backend/models/Class.ts>), [Subject](<src/backend/models/Subject.ts>), [Teacher](<src/backend/models/Teacher.ts>) |
| [src/backend/models/User.ts](<src/backend/models/User.ts>) | User | — |

## Business services

- [src/backend/services/accessRole.service.ts](<src/backend/services/accessRole.service.ts>)
- [src/backend/services/accounting.service.ts](<src/backend/services/accounting.service.ts>)
- [src/backend/services/admissionApplicant.service.ts](<src/backend/services/admissionApplicant.service.ts>)
- [src/backend/services/ai.service.ts](<src/backend/services/ai.service.ts>)
- [src/backend/services/assessment.service.ts](<src/backend/services/assessment.service.ts>)
- [src/backend/services/assistant.service.ts](<src/backend/services/assistant.service.ts>)
- [src/backend/services/attendance.service.ts](<src/backend/services/attendance.service.ts>)
- [src/backend/services/auth.service.ts](<src/backend/services/auth.service.ts>)
- [src/backend/services/campus.service.ts](<src/backend/services/campus.service.ts>)
- [src/backend/services/cascade.service.ts](<src/backend/services/cascade.service.ts>)
- [src/backend/services/chat.service.ts](<src/backend/services/chat.service.ts>)
- [src/backend/services/class.service.ts](<src/backend/services/class.service.ts>)
- [src/backend/services/dashboard.service.ts](<src/backend/services/dashboard.service.ts>)
- [src/backend/services/duplicate.service.ts](<src/backend/services/duplicate.service.ts>)
- [src/backend/services/elearning.service.ts](<src/backend/services/elearning.service.ts>)
- [src/backend/services/exam.service.ts](<src/backend/services/exam.service.ts>)
- [src/backend/services/examCenter.service.ts](<src/backend/services/examCenter.service.ts>)
- [src/backend/services/examWorkflow.service.ts](<src/backend/services/examWorkflow.service.ts>)
- [src/backend/services/fee.service.ts](<src/backend/services/fee.service.ts>)
- [src/backend/services/feeBilling.service.ts](<src/backend/services/feeBilling.service.ts>)
- [src/backend/services/frontdesk.service.ts](<src/backend/services/frontdesk.service.ts>)
- [src/backend/services/history.service.ts](<src/backend/services/history.service.ts>)
- [src/backend/services/homework.service.ts](<src/backend/services/homework.service.ts>)
- [src/backend/services/hr.service.ts](<src/backend/services/hr.service.ts>)
- [src/backend/services/index.ts](<src/backend/services/index.ts>)
- [src/backend/services/inventory.service.ts](<src/backend/services/inventory.service.ts>)
- [src/backend/services/library.service.ts](<src/backend/services/library.service.ts>)
- [src/backend/services/mastery.service.ts](<src/backend/services/mastery.service.ts>)
- [src/backend/services/messaging.service.ts](<src/backend/services/messaging.service.ts>)
- [src/backend/services/notice.service.ts](<src/backend/services/notice.service.ts>)
- [src/backend/services/numbering.service.ts](<src/backend/services/numbering.service.ts>)
- [src/backend/services/operationsReconciliation.service.ts](<src/backend/services/operationsReconciliation.service.ts>)
- [src/backend/services/party.service.ts](<src/backend/services/party.service.ts>)
- [src/backend/services/password.service.ts](<src/backend/services/password.service.ts>)
- [src/backend/services/platform.service.ts](<src/backend/services/platform.service.ts>)
- [src/backend/services/program.service.ts](<src/backend/services/program.service.ts>)
- [src/backend/services/reports.service.ts](<src/backend/services/reports.service.ts>)
- [src/backend/services/reset.service.ts](<src/backend/services/reset.service.ts>)
- [src/backend/services/salaryTax.service.ts](<src/backend/services/salaryTax.service.ts>)
- [src/backend/services/sampleData.service.ts](<src/backend/services/sampleData.service.ts>)
- [src/backend/services/semester.service.ts](<src/backend/services/semester.service.ts>)
- [src/backend/services/session.service.ts](<src/backend/services/session.service.ts>)
- [src/backend/services/settings.service.ts](<src/backend/services/settings.service.ts>)
- [src/backend/services/site.service.ts](<src/backend/services/site.service.ts>)
- [src/backend/services/staff.service.ts](<src/backend/services/staff.service.ts>)
- [src/backend/services/student.service.ts](<src/backend/services/student.service.ts>)
- [src/backend/services/studentDocs.service.ts](<src/backend/services/studentDocs.service.ts>)
- [src/backend/services/studentImport.service.ts](<src/backend/services/studentImport.service.ts>)
- [src/backend/services/studentLeave.service.ts](<src/backend/services/studentLeave.service.ts>)
- [src/backend/services/studentProfile.service.ts](<src/backend/services/studentProfile.service.ts>)
- [src/backend/services/subject.service.ts](<src/backend/services/subject.service.ts>)
- [src/backend/services/tax.service.ts](<src/backend/services/tax.service.ts>)
- [src/backend/services/teacher.service.ts](<src/backend/services/teacher.service.ts>)
- [src/backend/services/timetable.service.ts](<src/backend/services/timetable.service.ts>)

## HTTP controllers

- [src/backend/controllers/ai.controller.ts](<src/backend/controllers/ai.controller.ts>)
- [src/backend/controllers/assistant.controller.ts](<src/backend/controllers/assistant.controller.ts>)
- [src/backend/controllers/attendance.controller.ts](<src/backend/controllers/attendance.controller.ts>)
- [src/backend/controllers/auth.controller.ts](<src/backend/controllers/auth.controller.ts>)
- [src/backend/controllers/campus.controller.ts](<src/backend/controllers/campus.controller.ts>)
- [src/backend/controllers/chat.controller.ts](<src/backend/controllers/chat.controller.ts>)
- [src/backend/controllers/class.controller.ts](<src/backend/controllers/class.controller.ts>)
- [src/backend/controllers/dashboard.controller.ts](<src/backend/controllers/dashboard.controller.ts>)
- [src/backend/controllers/documentSend.controller.ts](<src/backend/controllers/documentSend.controller.ts>)
- [src/backend/controllers/exam.controller.ts](<src/backend/controllers/exam.controller.ts>)
- [src/backend/controllers/examCenter.controller.ts](<src/backend/controllers/examCenter.controller.ts>)
- [src/backend/controllers/examWorkflow.controller.ts](<src/backend/controllers/examWorkflow.controller.ts>)
- [src/backend/controllers/familyFee.controller.ts](<src/backend/controllers/familyFee.controller.ts>)
- [src/backend/controllers/fee.controller.ts](<src/backend/controllers/fee.controller.ts>)
- [src/backend/controllers/feeBilling.controller.ts](<src/backend/controllers/feeBilling.controller.ts>)
- [src/backend/controllers/frontdesk.controller.ts](<src/backend/controllers/frontdesk.controller.ts>)
- [src/backend/controllers/history.controller.ts](<src/backend/controllers/history.controller.ts>)
- [src/backend/controllers/homework.controller.ts](<src/backend/controllers/homework.controller.ts>)
- [src/backend/controllers/index.ts](<src/backend/controllers/index.ts>)
- [src/backend/controllers/mastery.controller.ts](<src/backend/controllers/mastery.controller.ts>)
- [src/backend/controllers/messaging.controller.ts](<src/backend/controllers/messaging.controller.ts>)
- [src/backend/controllers/modules.controller.ts](<src/backend/controllers/modules.controller.ts>)
- [src/backend/controllers/party.controller.ts](<src/backend/controllers/party.controller.ts>)
- [src/backend/controllers/password.controller.ts](<src/backend/controllers/password.controller.ts>)
- [src/backend/controllers/photo.controller.ts](<src/backend/controllers/photo.controller.ts>)
- [src/backend/controllers/platform.controller.ts](<src/backend/controllers/platform.controller.ts>)
- [src/backend/controllers/portal.controller.ts](<src/backend/controllers/portal.controller.ts>)
- [src/backend/controllers/program.controller.ts](<src/backend/controllers/program.controller.ts>)
- [src/backend/controllers/reset.controller.ts](<src/backend/controllers/reset.controller.ts>)
- [src/backend/controllers/schoolProfile.controller.ts](<src/backend/controllers/schoolProfile.controller.ts>)
- [src/backend/controllers/staff.controller.ts](<src/backend/controllers/staff.controller.ts>)
- [src/backend/controllers/student.controller.ts](<src/backend/controllers/student.controller.ts>)
- [src/backend/controllers/studentDocs.controller.ts](<src/backend/controllers/studentDocs.controller.ts>)
- [src/backend/controllers/studentImport.controller.ts](<src/backend/controllers/studentImport.controller.ts>)
- [src/backend/controllers/studentProfile.controller.ts](<src/backend/controllers/studentProfile.controller.ts>)
- [src/backend/controllers/subject.controller.ts](<src/backend/controllers/subject.controller.ts>)
- [src/backend/controllers/tax.controller.ts](<src/backend/controllers/tax.controller.ts>)
- [src/backend/controllers/teacher.controller.ts](<src/backend/controllers/teacher.controller.ts>)
- [src/backend/controllers/teacherProfile.controller.ts](<src/backend/controllers/teacherProfile.controller.ts>)

## Input validators

- [src/backend/validators/attendance.validator.ts](<src/backend/validators/attendance.validator.ts>)
- [src/backend/validators/auth.validator.ts](<src/backend/validators/auth.validator.ts>)
- [src/backend/validators/class.validator.ts](<src/backend/validators/class.validator.ts>)
- [src/backend/validators/exam.validator.ts](<src/backend/validators/exam.validator.ts>)
- [src/backend/validators/examWorkflow.validator.ts](<src/backend/validators/examWorkflow.validator.ts>)
- [src/backend/validators/fee.validator.ts](<src/backend/validators/fee.validator.ts>)
- [src/backend/validators/index.ts](<src/backend/validators/index.ts>)
- [src/backend/validators/modules.validator.ts](<src/backend/validators/modules.validator.ts>)
- [src/backend/validators/program.validator.ts](<src/backend/validators/program.validator.ts>)
- [src/backend/validators/student.validator.ts](<src/backend/validators/student.validator.ts>)
- [src/backend/validators/subject.validator.ts](<src/backend/validators/subject.validator.ts>)
- [src/backend/validators/teacher.validator.ts](<src/backend/validators/teacher.validator.ts>)

## Backend shared logic

- [src/backend/lib/academicClassLabel.ts](<src/backend/lib/academicClassLabel.ts>)
- [src/backend/lib/audit.ts](<src/backend/lib/audit.ts>)
- [src/backend/lib/branch.ts](<src/backend/lib/branch.ts>)
- [src/backend/lib/challanLink.ts](<src/backend/lib/challanLink.ts>)
- [src/backend/lib/cookies.ts](<src/backend/lib/cookies.ts>)
- [src/backend/lib/courseProgress.ts](<src/backend/lib/courseProgress.ts>)
- [src/backend/lib/credentialStatus.ts](<src/backend/lib/credentialStatus.ts>)
- [src/backend/lib/customFields.ts](<src/backend/lib/customFields.ts>)
- [src/backend/lib/examMath.ts](<src/backend/lib/examMath.ts>)
- [src/backend/lib/feeMath.ts](<src/backend/lib/feeMath.ts>)
- [src/backend/lib/grading.ts](<src/backend/lib/grading.ts>)
- [src/backend/lib/http.ts](<src/backend/lib/http.ts>)
- [src/backend/lib/images.ts](<src/backend/lib/images.ts>)
- [src/backend/lib/index.ts](<src/backend/lib/index.ts>)
- [src/backend/lib/letterhead.ts](<src/backend/lib/letterhead.ts>)
- [src/backend/lib/mailer.ts](<src/backend/lib/mailer.ts>)
- [src/backend/lib/moduleLoader.ts](<src/backend/lib/moduleLoader.ts>)
- [src/backend/lib/password.ts](<src/backend/lib/password.ts>)
- [src/backend/lib/pdf.ts](<src/backend/lib/pdf.ts>)
- [src/backend/lib/portal.ts](<src/backend/lib/portal.ts>)
- [src/backend/lib/programProgress.ts](<src/backend/lib/programProgress.ts>)
- [src/backend/lib/rateLimit.ts](<src/backend/lib/rateLimit.ts>)
- [src/backend/lib/session.ts](<src/backend/lib/session.ts>)
- [src/backend/lib/setupHistory.ts](<src/backend/lib/setupHistory.ts>)
- [src/backend/lib/syllabusHistory.ts](<src/backend/lib/syllabusHistory.ts>)
- [src/backend/lib/workflowEngine.ts](<src/backend/lib/workflowEngine.ts>)

## Shared application logic

- [src/lib/access.ts](<src/lib/access.ts>)
- [src/lib/api.ts](<src/lib/api.ts>)
- [src/lib/auth.ts](<src/lib/auth.ts>)
- [src/lib/barcode.ts](<src/lib/barcode.ts>)
- [src/lib/challanTerms.ts](<src/lib/challanTerms.ts>)
- [src/lib/currency.ts](<src/lib/currency.ts>)
- [src/lib/db.ts](<src/lib/db.ts>)
- [src/lib/dialog.ts](<src/lib/dialog.ts>)
- [src/lib/documentSignatures.ts](<src/lib/documentSignatures.ts>)
- [src/lib/downloadCsv.ts](<src/lib/downloadCsv.ts>)
- [src/lib/gradingScale.ts](<src/lib/gradingScale.ts>)
- [src/lib/lessonQuiz.ts](<src/lib/lessonQuiz.ts>)
- [src/lib/mastery.mjs](<src/lib/mastery.mjs>)
- [src/lib/people-form-fields.ts](<src/lib/people-form-fields.ts>)
- [src/lib/print.ts](<src/lib/print.ts>)
- [src/lib/public-request-path.ts](<src/lib/public-request-path.ts>)
- [src/lib/session.ts](<src/lib/session.ts>)
- [src/lib/software-updates.ts](<src/lib/software-updates.ts>)
- [src/lib/theme.ts](<src/lib/theme.ts>)
- [src/lib/types.ts](<src/lib/types.ts>)
- [src/lib/useSchoolProfile.ts](<src/lib/useSchoolProfile.ts>)
- [src/lib/validations.ts](<src/lib/validations.ts>)

## UI components

- [src/components/accounting/AccountForms.tsx](<src/components/accounting/AccountForms.tsx>)
- [src/components/accounting/autoDescription.ts](<src/components/accounting/autoDescription.ts>)
- [src/components/accounting/CoaSetup.tsx](<src/components/accounting/CoaSetup.tsx>)
- [src/components/accounting/PartyLedger.tsx](<src/components/accounting/PartyLedger.tsx>)
- [src/components/accounting/QbVoucher.tsx](<src/components/accounting/QbVoucher.tsx>)
- [src/components/accounting/Reports.tsx](<src/components/accounting/Reports.tsx>)
- [src/components/AppShell.tsx](<src/components/AppShell.tsx>)
- [src/components/AssistantPanel.tsx](<src/components/AssistantPanel.tsx>)
- [src/components/EarlyLessonPlayer.tsx](<src/components/EarlyLessonPlayer.tsx>)
- [src/components/elearning/Catalogue.tsx](<src/components/elearning/Catalogue.tsx>)
- [src/components/elearning/CourseProgressPanel.tsx](<src/components/elearning/CourseProgressPanel.tsx>)
- [src/components/elearning/IdentityBar.tsx](<src/components/elearning/IdentityBar.tsx>)
- [src/components/elearning/LearnerCredentials.tsx](<src/components/elearning/LearnerCredentials.tsx>)
- [src/components/elearning/Materials.tsx](<src/components/elearning/Materials.tsx>)
- [src/components/elearning/MyCourses.tsx](<src/components/elearning/MyCourses.tsx>)
- [src/components/elearning/ProgramPanel.tsx](<src/components/elearning/ProgramPanel.tsx>)
- [src/components/exams/ExamCenter.tsx](<src/components/exams/ExamCenter.tsx>)
- [src/components/exams/FinalResult.tsx](<src/components/exams/FinalResult.tsx>)
- [src/components/exams/ResultRegister.tsx](<src/components/exams/ResultRegister.tsx>)
- [src/components/fees/BatchActions.tsx](<src/components/fees/BatchActions.tsx>)
- [src/components/fees/BranchReportFilter.tsx](<src/components/fees/BranchReportFilter.tsx>)
- [src/components/fees/Defaulters.tsx](<src/components/fees/Defaulters.tsx>)
- [src/components/fees/FamilyPayment.tsx](<src/components/fees/FamilyPayment.tsx>)
- [src/components/fees/FeeCollections.tsx](<src/components/fees/FeeCollections.tsx>)
- [src/components/fees/FeeTools.tsx](<src/components/fees/FeeTools.tsx>)
- [src/components/forms/PeopleForms.tsx](<src/components/forms/PeopleForms.tsx>)
- [src/components/forms/SchoolForms.tsx](<src/components/forms/SchoolForms.tsx>)
- [src/components/HomeSlider.tsx](<src/components/HomeSlider.tsx>)
- [src/components/hr/PayrollAutomation.tsx](<src/components/hr/PayrollAutomation.tsx>)
- [src/components/hr/SalaryLines.tsx](<src/components/hr/SalaryLines.tsx>)
- [src/components/hr/SalaryTaxSettings.tsx](<src/components/hr/SalaryTaxSettings.tsx>)
- [src/components/Icons.tsx](<src/components/Icons.tsx>)
- [src/components/inventory/InventoryReports.tsx](<src/components/inventory/InventoryReports.tsx>)
- [src/components/inventory/QbStockVoucher.tsx](<src/components/inventory/QbStockVoucher.tsx>)
- [src/components/inventory/StockLedger.tsx](<src/components/inventory/StockLedger.tsx>)
- [src/components/inventory/SupplierSelect.tsx](<src/components/inventory/SupplierSelect.tsx>)
- [src/components/learning/SyllabusPacks.tsx](<src/components/learning/SyllabusPacks.tsx>)
- [src/components/LoginAccess.tsx](<src/components/LoginAccess.tsx>)
- [src/components/PasswordRules.tsx](<src/components/PasswordRules.tsx>)
- [src/components/PersonPhoto.tsx](<src/components/PersonPhoto.tsx>)
- [src/components/print/AccountingStatementPrint.tsx](<src/components/print/AccountingStatementPrint.tsx>)
- [src/components/print/ExamPrints.tsx](<src/components/print/ExamPrints.tsx>)
- [src/components/print/FamilyLedgerPrint.tsx](<src/components/print/FamilyLedgerPrint.tsx>)
- [src/components/print/FeePrints.tsx](<src/components/print/FeePrints.tsx>)
- [src/components/print/FinalResultCards.tsx](<src/components/print/FinalResultCards.tsx>)
- [src/components/print/LedgerPrint.tsx](<src/components/print/LedgerPrint.tsx>)
- [src/components/print/NoticePrint.tsx](<src/components/print/NoticePrint.tsx>)
- [src/components/print/PayslipPrint.tsx](<src/components/print/PayslipPrint.tsx>)
- [src/components/print/PrintShell.tsx](<src/components/print/PrintShell.tsx>)
- [src/components/print/StockVoucherPrint.tsx](<src/components/print/StockVoucherPrint.tsx>)
- [src/components/print/StudentPrints.tsx](<src/components/print/StudentPrints.tsx>)
- [src/components/print/TaxCertificatePrint.tsx](<src/components/print/TaxCertificatePrint.tsx>)
- [src/components/print/TranscriptPrint.tsx](<src/components/print/TranscriptPrint.tsx>)
- [src/components/print/VoucherPrint.tsx](<src/components/print/VoucherPrint.tsx>)
- [src/components/PwaRegister.tsx](<src/components/PwaRegister.tsx>)
- [src/components/SendDocument.tsx](<src/components/SendDocument.tsx>)
- [src/components/settings/CampusLogo.tsx](<src/components/settings/CampusLogo.tsx>)
- [src/components/settings/DocumentSignatures.tsx](<src/components/settings/DocumentSignatures.tsx>)
- [src/components/settings/SampleData.tsx](<src/components/settings/SampleData.tsx>)
- [src/components/settings/SchoolBackups.tsx](<src/components/settings/SchoolBackups.tsx>)
- [src/components/settings/SoftwareUpdates.tsx](<src/components/settings/SoftwareUpdates.tsx>)
- [src/components/settings/StartFresh.tsx](<src/components/settings/StartFresh.tsx>)
- [src/components/settings/TaxSettings.tsx](<src/components/settings/TaxSettings.tsx>)
- [src/components/SetupHistory.tsx](<src/components/SetupHistory.tsx>)
- [src/components/SiteChat.tsx](<src/components/SiteChat.tsx>)
- [src/components/students/ImportStudents.tsx](<src/components/students/ImportStudents.tsx>)
- [src/components/students/SemesterRegistration.tsx](<src/components/students/SemesterRegistration.tsx>)
- [src/components/students/StudentLeaveRequests.tsx](<src/components/students/StudentLeaveRequests.tsx>)
- [src/components/students/StudentLeaveReview.tsx](<src/components/students/StudentLeaveReview.tsx>)
- [src/components/students/StudentLifecycle.tsx](<src/components/students/StudentLifecycle.tsx>)
- [src/components/students/StudentProfileView.tsx](<src/components/students/StudentProfileView.tsx>)
- [src/components/TableExport.tsx](<src/components/TableExport.tsx>)
- [src/components/ui.tsx](<src/components/ui.tsx>)

## Other application source and assets

- [src/app/(app)/dashboard/RoleDashboards.tsx](<src/app/(app)/dashboard/RoleDashboards.tsx>)
- [src/app/api/README.md](<src/app/api/README.md>)
- [src/app/favicon.ico](<src/app/favicon.ico>)
- [src/app/fonts/noto-nastaliq-urdu-arabic-400-normal.woff2](<src/app/fonts/noto-nastaliq-urdu-arabic-400-normal.woff2>)
- [src/app/fonts/noto-nastaliq-urdu-arabic-600-normal.woff2](<src/app/fonts/noto-nastaliq-urdu-arabic-600-normal.woff2>)
- [src/app/fonts/README.md](<src/app/fonts/README.md>)
- [src/app/fonts/space-mono-latin-400-normal.woff2](<src/app/fonts/space-mono-latin-400-normal.woff2>)
- [src/app/fonts/space-mono-latin-700-normal.woff2](<src/app/fonts/space-mono-latin-700-normal.woff2>)
- [src/app/fonts/spectral-latin-500-normal.woff2](<src/app/fonts/spectral-latin-500-normal.woff2>)
- [src/app/fonts/spectral-latin-600-normal.woff2](<src/app/fonts/spectral-latin-600-normal.woff2>)
- [src/app/fonts/spectral-latin-700-normal.woff2](<src/app/fonts/spectral-latin-700-normal.woff2>)
- [src/app/fonts/work-sans-latin-400-normal.woff2](<src/app/fonts/work-sans-latin-400-normal.woff2>)
- [src/app/fonts/work-sans-latin-500-normal.woff2](<src/app/fonts/work-sans-latin-500-normal.woff2>)
- [src/app/fonts/work-sans-latin-600-normal.woff2](<src/app/fonts/work-sans-latin-600-normal.woff2>)
- [src/app/fonts/work-sans-latin-700-normal.woff2](<src/app/fonts/work-sans-latin-700-normal.woff2>)
- [src/app/globals.css](<src/app/globals.css>)
- [src/backend/config/database.ts](<src/backend/config/database.ts>)
- [src/backend/config/env.ts](<src/backend/config/env.ts>)
- [src/backend/data/courseOutlines.ts](<src/backend/data/courseOutlines.ts>)
- [src/backend/data/curriculum.ts](<src/backend/data/curriculum.ts>)
- [src/backend/data/releases.json](<src/backend/data/releases.json>)
- [src/backend/data/visualLessonPacks.ts](<src/backend/data/visualLessonPacks.ts>)
- [src/backend/index.ts](<src/backend/index.ts>)
- [src/backend/README.md](<src/backend/README.md>)
- [src/backend/types/index.ts](<src/backend/types/index.ts>)
- [src/instrumentation.ts](<src/instrumentation.ts>)
- [src/models/Attendance.ts](<src/models/Attendance.ts>)
- [src/models/Class.ts](<src/models/Class.ts>)
- [src/models/Exam.ts](<src/models/Exam.ts>)
- [src/models/Fee.ts](<src/models/Fee.ts>)
- [src/models/index.ts](<src/models/index.ts>)
- [src/models/Student.ts](<src/models/Student.ts>)
- [src/models/Subject.ts](<src/models/Subject.ts>)
- [src/models/Teacher.ts](<src/models/Teacher.ts>)
- [src/models/User.ts](<src/models/User.ts>)
- [src/proxy.ts](<src/proxy.ts>)

## Database migrations

- [migrations/20261202_001_release_audit.cjs](<migrations/20261202_001_release_audit.cjs>)
- [migrations/20261204_001_quiz_attempt_guards.cjs](<migrations/20261204_001_quiz_attempt_guards.cjs>)
- [migrations/20261204_002_homework_submissions.cjs](<migrations/20261204_002_homework_submissions.cjs>)
- [migrations/20261205_001_unique_exam_result_sources.cjs](<migrations/20261205_001_unique_exam_result_sources.cjs>)
- [migrations/20261205_002_fixed_bill_drafts.cjs](<migrations/20261205_002_fixed_bill_drafts.cjs>)
- [migrations/20261206_001_course_progress_indexes.cjs](<migrations/20261206_001_course_progress_indexes.cjs>)
- [migrations/20261206_002_program_certificates.cjs](<migrations/20261206_002_program_certificates.cjs>)

## Deployment source

- [deploy/start.bat](<deploy/start.bat>)
- [deploy/update.bat](<deploy/update.bat>)
- [deploy/windows/build.ps1](<deploy/windows/build.ps1>)
- [deploy/windows/download.cjs](<deploy/windows/download.cjs>)
- [deploy/windows/Install-WithDiagnostics.ps1](<deploy/windows/Install-WithDiagnostics.ps1>)
- [deploy/windows/package.cjs](<deploy/windows/package.cjs>)
- [deploy/windows/package.test.cjs](<deploy/windows/package.test.cjs>)
- [deploy/windows/Publish-Release.ps1](<deploy/windows/Publish-Release.ps1>)
- [deploy/windows/README.md](<deploy/windows/README.md>)
- [deploy/windows/Repair-Update.ps1](<deploy/windows/Repair-Update.ps1>)
- [deploy/windows/restore.cjs](<deploy/windows/restore.cjs>)
- [deploy/windows/Save-ReleaseArtifacts.ps1](<deploy/windows/Save-ReleaseArtifacts.ps1>)
- [deploy/windows/Server.iss](<deploy/windows/Server.iss>)
- [deploy/windows/server.ps1](<deploy/windows/server.ps1>)
- [deploy/windows/smoke.cjs](<deploy/windows/smoke.cjs>)
- [deploy/windows/snapshot.cjs](<deploy/windows/snapshot.cjs>)
- [deploy/windows/Stage-SabaqStatic.ps1](<deploy/windows/Stage-SabaqStatic.ps1>)
- [deploy/windows/sync.cjs](<deploy/windows/sync.cjs>)
- [deploy/windows/Test-InstalledRelease.ps1](<deploy/windows/Test-InstalledRelease.ps1>)
- [deploy/windows/Verify-Update.ps1](<deploy/windows/Verify-Update.ps1>)

## Windows runtime source

- [release/runtime/runtime.json](<release/runtime/runtime.json>)
- [release/runtime/scripts/windows/backup-runtime/backup.ps1](<release/runtime/scripts/windows/backup-runtime/backup.ps1>)
- [release/runtime/scripts/windows/backup-runtime/drive-mirror.ps1](<release/runtime/scripts/windows/backup-runtime/drive-mirror.ps1>)
- [release/runtime/scripts/windows/backup-runtime/maintenance.ps1](<release/runtime/scripts/windows/backup-runtime/maintenance.ps1>)
- [release/runtime/scripts/windows/backup-runtime/Open-PCBackupFolder.ps1](<release/runtime/scripts/windows/backup-runtime/Open-PCBackupFolder.ps1>)
- [release/runtime/scripts/windows/backup-runtime/pc-backup.ps1](<release/runtime/scripts/windows/backup-runtime/pc-backup.ps1>)
- [release/runtime/scripts/windows/backup-runtime/rclone-license.txt](<release/runtime/scripts/windows/backup-runtime/rclone-license.txt>)
- [release/runtime/scripts/windows/backup-runtime/restore.ps1](<release/runtime/scripts/windows/backup-runtime/restore.ps1>)
- [release/runtime/scripts/windows/backup-runtime/rollback.ps1](<release/runtime/scripts/windows/backup-runtime/rollback.ps1>)
- [release/runtime/scripts/windows/backup-runtime/update.ps1](<release/runtime/scripts/windows/backup-runtime/update.ps1>)
- [release/runtime/scripts/windows/common.ps1](<release/runtime/scripts/windows/common.ps1>)
- [release/runtime/scripts/windows/Connect-DriveMirror.ps1](<release/runtime/scripts/windows/Connect-DriveMirror.ps1>)
- [release/runtime/scripts/windows/Connect-PCBackup.ps1](<release/runtime/scripts/windows/Connect-PCBackup.ps1>)
- [release/runtime/scripts/windows/github-release.mjs](<release/runtime/scripts/windows/github-release.mjs>)
- [release/runtime/scripts/windows/Install-BackupRuntime.ps1](<release/runtime/scripts/windows/Install-BackupRuntime.ps1>)
- [release/runtime/scripts/windows/sync.mjs](<release/runtime/scripts/windows/sync.mjs>)

## Development scripts and tests

- [scripts/academic-class-label.test.mjs](<scripts/academic-class-label.test.mjs>)
- [scripts/attendance-validator.test.mjs](<scripts/attendance-validator.test.mjs>)
- [scripts/auth-lib.test.mjs](<scripts/auth-lib.test.mjs>)
- [scripts/backup-school.bat](<scripts/backup-school.bat>)
- [scripts/backup-school.ps1](<scripts/backup-school.ps1>)
- [scripts/course-progress.test.mjs](<scripts/course-progress.test.mjs>)
- [scripts/create-school-launcher.ps1](<scripts/create-school-launcher.ps1>)
- [scripts/credential-status.test.mjs](<scripts/credential-status.test.mjs>)
- [scripts/db/backup.js](<scripts/db/backup.js>)
- [scripts/db/normalization-preflight.js](<scripts/db/normalization-preflight.js>)
- [scripts/db/normalization-preflight.test.js](<scripts/db/normalization-preflight.test.js>)
- [scripts/db/verify-backup.js](<scripts/db/verify-backup.js>)
- [scripts/db/verify-backup.test.js](<scripts/db/verify-backup.test.js>)
- [scripts/db/verify-student-foundation.js](<scripts/db/verify-student-foundation.js>)
- [scripts/eligibility-audit.cjs](<scripts/eligibility-audit.cjs>)
- [scripts/fee-exam-logic.test.mjs](<scripts/fee-exam-logic.test.mjs>)
- [scripts/fixed-bill-migration.test.js](<scripts/fixed-bill-migration.test.js>)
- [scripts/homework-submission-migration.test.js](<scripts/homework-submission-migration.test.js>)
- [scripts/install-production.ps1](<scripts/install-production.ps1>)
- [scripts/install-school.bat](<scripts/install-school.bat>)
- [scripts/lesson-activities.test.mjs](<scripts/lesson-activities.test.mjs>)
- [scripts/local-server.mjs](<scripts/local-server.mjs>)
- [scripts/mastery.test.js](<scripts/mastery.test.js>)
- [scripts/material-validation.test.js](<scripts/material-validation.test.js>)
- [scripts/migrations/20260817_001_baseline.js](<scripts/migrations/20260817_001_baseline.js>)
- [scripts/migrations/20260817_002_seed_exam_types.js](<scripts/migrations/20260817_002_seed_exam_types.js>)
- [scripts/migrations/20261129_003_student_foundation_backfill.js](<scripts/migrations/20261129_003_student_foundation_backfill.js>)
- [scripts/migrations/README.md](<scripts/migrations/README.md>)
- [scripts/migrations/run.js](<scripts/migrations/run.js>)
- [scripts/mongo/README.md](<scripts/mongo/README.md>)
- [scripts/mongo/seed_coa.js](<scripts/mongo/seed_coa.js>)
- [scripts/mongo/seed_workflows.js](<scripts/mongo/seed_workflows.js>)
- [scripts/program-progress.test.mjs](<scripts/program-progress.test.mjs>)
- [scripts/quiz-attempt-guards.test.js](<scripts/quiz-attempt-guards.test.js>)
- [scripts/quiz-validation.test.js](<scripts/quiz-validation.test.js>)
- [scripts/release/auto-notes.mjs](<scripts/release/auto-notes.mjs>)
- [scripts/release/auto-notes.test.mjs](<scripts/release/auto-notes.test.mjs>)
- [scripts/release/build-update-package.mjs](<scripts/release/build-update-package.mjs>)
- [scripts/release/github-release.test.mjs](<scripts/release/github-release.test.mjs>)
- [scripts/release/package-filters.mjs](<scripts/release/package-filters.mjs>)
- [scripts/release/smoke-form-writes.mjs](<scripts/release/smoke-form-writes.mjs>)
- [scripts/release/smoke-modules.mjs](<scripts/release/smoke-modules.mjs>)
- [scripts/release/smoke-upgrade.mjs](<scripts/release/smoke-upgrade.mjs>)
- [scripts/release/verify-package.mjs](<scripts/release/verify-package.mjs>)
- [scripts/release/verify-package.test.mjs](<scripts/release/verify-package.test.mjs>)
- [scripts/run-school-production.ps1](<scripts/run-school-production.ps1>)
- [scripts/service-worker.test.mjs](<scripts/service-worker.test.mjs>)
- [scripts/setup-google-drive-backup.ps1](<scripts/setup-google-drive-backup.ps1>)
- [scripts/setup-local-ai.bat](<scripts/setup-local-ai.bat>)
- [scripts/student-status-audit.cjs](<scripts/student-status-audit.cjs>)
- [scripts/syllabus-history.test.mjs](<scripts/syllabus-history.test.mjs>)
- [scripts/test-payroll-ledger.test.js](<scripts/test-payroll-ledger.test.js>)
- [scripts/update-system-map.mjs](<scripts/update-system-map.mjs>)
- [scripts/visual-lesson-content.test.js](<scripts/visual-lesson-content.test.js>)
- [scripts/windows/Set-SchoolBrand.ps1](<scripts/windows/Set-SchoolBrand.ps1>)

## GitHub workflows

- [.github/workflows/azure-webapps-node.yml](<.github/workflows/azure-webapps-node.yml>)
- [.github/workflows/quality.yml](<.github/workflows/quality.yml>)
- [.github/workflows/release.yml](<.github/workflows/release.yml>)
- [.github/workflows/verify.yml](<.github/workflows/verify.yml>)
- [.github/workflows/windows-package.yml](<.github/workflows/windows-package.yml>)

## Public assets

- [public/file.svg](<public/file.svg>)
- [public/globe.svg](<public/globe.svg>)
- [public/next.svg](<public/next.svg>)
- [public/sw.js](<public/sw.js>)
- [public/vercel.svg](<public/vercel.svg>)
- [public/window.svg](<public/window.svg>)
