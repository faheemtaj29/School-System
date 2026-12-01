# Backend Guide — School Management System

This folder is the **server-side** of the app. Frontend UI lives in `src/app` and `src/components`.

## Folder map (read top → bottom)

```
src/backend/
├── README.md              ← you are here
├── index.ts               ← public exports overview
├── config/                ← env + database connection
├── types/                 ← shared TypeScript types
├── lib/                   ← low-level helpers (HTTP, JWT, passwords)
├── models/                ← Mongoose schemas (MongoDB collections)
├── validators/            ← Zod request validation schemas
├── services/              ← business logic (DB queries, rules)
└── controllers/           ← HTTP handlers (parse → validate → service → JSON)
```

## Request flow

```
Browser / Frontend
      │
      ▼
src/app/api/**/route.ts     ← thin Next.js route (1–3 lines)
      │
      ▼
controllers/*               ← auth check, parse body, map status codes
      │
      ▼
validators/*                ← Zod schemas (reject bad input early)
      │
      ▼
services/*                  ← create / update / list / delete + populate
      │
      ▼
models/*                    ← Mongoose documents
      │
      ▼
MongoDB
```

## Who edits what?

| Task | Edit here |
|------|-----------|
| Add a MongoDB field | `models/` |
| Change validation rules | `validators/` |
| Change business rules / queries | `services/` |
| Change API status / response shape | `controllers/` |
| Add a new HTTP endpoint | `controllers/` + thin `src/app/api/.../route.ts` |
| DB connection / secrets | `config/` |

## Modules

The folder currently contains **37 controllers, 50 services, 40 models and 11 shared
validators**. Core modules follow the flow above; newer modules (campus, learning,
portal, site) still have some inline logic in their route files.

| Module | Model(s) | Service | API |
|--------|----------|---------|-----|
| Auth / access roles | User, AccessRole, PasswordReset | auth, accessRole, password | `/api/auth/*`, `/api/access*` |
| Students / staff | Student, Teacher, Staff, StudentNote | student, teacher, studentProfile, staff | `/api/students`, `/api/teachers`, `/api/staff` |
| Classes / subjects | Class, Subject | class, subject | `/api/classes`, `/api/subjects` |
| Attendance | Attendance | attendance | `/api/attendance` |
| Exams | Exam, ExamWorkflow models | exam, examCenter | `/api/exams/*` |
| Fees | Fee, FeeFoundation models | fee, feeBilling | `/api/fees/*` |
| Accounting | Account, Voucher, Ledger, Tax | accounting, tax, party | `/api/accounting`, `/api/taxes`, `/api/parties` |
| HR / inventory | Payslip, Leave, Stock | hr, inventory | `/api/hr/*`, `/api/inventory` |
| Website / portal | Admission, Career, Chat | admissionApplicant, chat, portal | `/api/site/*`, `/api/portal/*`, `/api/public/*` |
| Learning | Syllabus, VisualLesson, Homework | elearning, homework, assistant | `/api/learning/*`, `/api/homework`, `/api/assistant` |
| Settings / platform | Setting, AuditEvent, Campus | settings, platform, campus | `/api/settings/*`, `/api/platform`, `/api/campus` |
| Dashboard / reports | (aggregates) | dashboard, reports | `/api/dashboard`, `/api/reports` |

## Import alias

```ts
import { studentController } from "@/backend/controllers/student.controller";
import { Student } from "@/backend/models";
import { dbConnect } from "@/backend/config/database";
```

## Env vars (see `.env.local`)

- `MONGODB_URI` — MongoDB connection string
- `JWT_SECRET` — session token secret (32+ random characters; **never share `.env.local`**)
- `TRUST_PROXY` — set to `1` only when running behind a known reverse proxy; otherwise proxy IP headers are ignored for rate limiting
- `PUPPETEER_SANDBOX` — set to `1` to force the Chrome sandbox on Windows (on by default on Linux)
- `PUBLIC_BASE_URL`, SMTP settings — see `.env.local.example`

## Security conventions

- `requireAuth(roles?, permission?)` in `lib/http.ts` re-resolves **every** session from
  MongoDB via `liveAccess`, so deactivated/demoted accounts lose access immediately.
- Teachers are class-scoped through `lib/portal.ts` (`canAccessClass`, `canSeeStudent`).
- Signed share/challan links (`lib/challanLink.ts`) expire after 30 days.
- Login lockout is account-based (10 attempts / 15 minutes) and does not trust spoofable IP headers.
