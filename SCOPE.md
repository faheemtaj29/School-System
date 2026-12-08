# School Management System (Full Scope) — white-label ready

All-in-one school ERP covering forms, academics, finance, HR, inventory,
accounting, reports/print, notices and settings.

**Legend:** ✅ Built · 🟡 Partial · ⬜ Planned

---

## Built modules (live in app)

| Module | Path | Status |
|--------|------|--------|
| Dashboard (KPIs + graphs) | `/dashboard` | ✅ |
| Students + admission forms | `/students` | ✅ |
| Teachers & Staff | `/teachers` | ✅ |
| Classes & Sections | `/classes` | ✅ |
| Subjects | `/subjects` | ✅ |
| Attendance | `/attendance` | ✅ |
| Exams & Results | `/exams` | ✅ |
| Fee Vouchers | `/fees` | ✅ |
| Accounting (income/expense) | `/accounting` | ✅ |
| Inventory / Store | `/inventory` | ✅ |
| HR & Payroll + Leave | `/hr` | ✅ |
| Notices & Events | `/notices` | ✅ |
| Reports & Print | `/reports` | ✅ |
| Settings | `/settings` | ✅ |
| Auth / Setup | `/login`, `/setup` | ✅ |

---

## Platform foundations

| Area | Status |
|------|--------|
| Auth (JWT cookie, DB-revalidated every request) | ✅ |
| Roles (admin/teacher/custom access roles) | ✅ |
| Multi-campus | ✅ (`/api/campus`, `/campus`) |
| Notifications SMS/WhatsApp | 🟡 (toggles in Settings) |
| File uploads | ✅ (student/staff photos, logos, lecture uploads) |
| Audit log | ✅ (`AuditEvent`, audit views in accounting/inventory/platform) |
| Signed, expiring share links | ✅ (30 days) |
| Global security headers | ✅ |

---

## Live but incomplete / planned next

Timetable, Transport, Hostel, Library and Certificate generator exist as modules in
`CampusModules.ts` but are not yet exposed as complete workflows. Online payments are
planned. RBAC is live (custom access roles + permissions) but some newer route files
still keep authorization inline and are being moved behind the service layer.

---

_See `docs/STRUCTURE.md` and `src/backend/README.md` for code layout._

## Added later (current state)

- Roles/permissions (RBAC) and an audit trail: fees, accounting, inventory, HR (leave, payroll), attendance, teachers, staff, students, classes, exams.
- Result rules: fail in any subject = FAIL; supply eligibility (Settings: "Supply allowed up to"); pass mark from Settings; board classes (9–12) noted as internal exams.
- Documents: result cards, final result cards, transcript, certificates, vouchers, ledgers, statements (income, balance sheet, cash flow, trial balance) — every one with school header, footer, QR and Code128 barcode.
- Send any document as PDF by WhatsApp, email or download (needs Chrome/Edge on the server; SMTP in .env.local for email).
- Fees: monthly billing, advance, **family payment** (one receipt for all of a parent's children) and family ledger.
- Campus Ops: edit buttons everywhere, transport routes with student assignment and fee billing.
- Front Desk: visitor gate pass and admission inquiries.
- Homework & diary.
- Inventory: barcode labels (single, multiple, A4 sticker sheet).
- Assistant (in app, accountant/teacher/staff modes, no outside AI) with a data error finder; website chat + WhatsApp button + live agent inbox.
- Deployment: see DEPLOY.md (school PC + Cloudflare Tunnel, `deploy\update.bat` for updates).
