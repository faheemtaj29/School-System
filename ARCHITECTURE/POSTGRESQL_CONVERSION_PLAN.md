# PostgreSQL Conversion Plan

## Decision

PostgreSQL is the target database. First complete and populate the normalized Mongo collections module by module. Then transfer that stable Mongo structure to PostgreSQL while keeping the current application screens and API request/response shapes.

## Current state

- The application uses Mongoose models across users, students, academics, fees, accounting, inventory, messaging, learning and platform modules.
- APIs import those models directly, so changing the connection URL alone cannot switch the database.
- `ObjectId`, embedded arrays, `Mixed` fields, `populate()` and Mongo aggregation need explicit relational mappings.
- Student and fee normalized Mongo collections are registered centrally and are the first collection groups to complete.
- No PostgreSQL schema or live data cutover has been applied yet.

## Target architecture

1. Keep route handlers and UI contracts stable.
2. Define a repository interface per business module. Route handlers and services call repositories rather than Mongoose models directly.
3. Implement PostgreSQL repositories and migrations. Choose one SQL access method and use it consistently. Initial recommendation: `pg` with versioned SQL migrations because it supports a direct relational mapping without tying this project to a second generated model layer.
4. Keep identifiers as UUIDs in PostgreSQL and maintain a migration map from every Mongo `_id` to UUID. Retain legacy Mongo ID strings in a migration reference column until cutover is reconciled.
5. Move embedded repeated records into child tables. Keep scalar profile values on their owning records. Use JSONB only for genuinely flexible custom fields and versioned AI payloads.
6. Use transactions for workflows that update fees, receipts and accounting vouchers together.

## Module conversion order

| Phase | Tables | Required reconciliation |
| --- | --- | --- |
| 0 | institutions, campuses, users, roles, permissions, audit events, academic sessions | User counts, login identities, role/access assignments, campus/session mappings |
| 1 | students, guardians, student_guardians, student_enrollments, student_documents, classes, sections, subjects, teacher_assignments | Student counts, class links, guardians, enrollment by session/campus |
| 2 | fee_heads, fee_structures, fee_structure_lines, fee_invoices, fee_invoice_lines, fee_receipts, fee_payment_allocations, concessions | Billed, paid, balance, discounts, late fees and receipt totals at cents precision |
| 3 | chart_of_accounts, parties, vouchers, voucher_lines, voucher_items, approvals | Debit equals credit per posted voucher, account balances and party balances |
| 4 | inventory_items, warehouses, stock_vouchers, stock_voucher_lines, stock_ledger, stock_balances | Quantity and valuation by item and campus/warehouse |
| 5 | attendance_sessions, attendance_entries, exams, exam_schedules, marks, results | Attendance counts, marks totals and published result snapshots |
| 6 | HR/payroll, admissions, learning, messaging, documents, workflows, reports | Module-specific record totals and important relationships |

## Cutover method

1. Establish the PostgreSQL environment and credentials in a new `DATABASE_URL` variable. Never print credentials in logs.
2. Add versioned PostgreSQL DDL and repository contracts without changing UI routes.
3. Build an offline export/import command that reads Mongo and writes PostgreSQL using an explicit ID map. It must support dry-run, resumable batches, source counts, row-level error output without PII, and reruns without duplicate rows.
4. Test against a copy of production data. Reconcile each phase before moving to the next.
5. Run the app against PostgreSQL in local mode and verify existing user flows. Keep a database snapshot and Mongo source available during the verification window.
6. Switch production after all module reconciliations pass. Only then remove Mongoose, Mongo URI configuration, Mongo backup/migration scripts, and legacy Mongo code.

## Guardrails

- No UI changes are part of the database conversion.
- No source Mongo records are deleted by export/import.
- Do not dual-write financial records until idempotency and failure recovery are verified.
- A module is considered converted only after its repositories are used by application code and its data reconciliation passes.
- Backup completion must be verified before any production import or cutover.

## Immediate implementation sequence

First finish the normalized Mongo collection schemas for every module and backfill/reconcile one complete module at a time. Then create shared ID mapping and PostgreSQL repositories. Migrate a database copy and run authentication and access checks before production cutover.
