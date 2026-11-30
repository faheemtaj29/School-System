# API routes (`src/app/api`)

**152 `route.ts` files** live here. They are Next.js entry points: most delegate to
`src/backend/controllers`, but newer modules (learning, portal, campus, site) still keep
some logic inline and are being moved behind the service layer.

All `/api/*` routes require the session cookie **except** the intentional public ones:
`/api/auth/*` handlers that guard themselves individually, `/api/site/*`, `/api/public/*`
and `/api/settings/logo`. See `src/proxy.ts` for the middleware gate.

## Endpoint map (by area)

| Area | Prefix | Notes |
|------|--------|-------|
| Auth | `/api/auth/*` | login, logout, me, password, forgot/reset, register, setup |
| Dashboard | `/api/dashboard` | KPIs and charts |
| Academics | `/api/students`, `/api/teachers`, `/api/classes`, `/api/subjects`, `/api/academics` | includes `[id]`, history, profile, photo, notes, import, id-cards |
| Attendance | `/api/attendance`, `/api/students/[id]/attendance` | teacher class-scoped |
| Exams | `/api/exams/*` | terms, types, schedules, center (plan/marks/results/slips/roll-numbers) |
| Fees | `/api/fees/*` | structure, challans, collections, defaulters, family, `[id]/collect|receipt` |
| Accounting | `/api/accounting`, `/api/parties`, `/api/taxes`, `/api/numbers` | vouchers and ledgers |
| Inventory | `/api/inventory` | stock, `[id]` |
| HR | `/api/hr/*`, `/api/staff` | leave, payslips, salary tax, ID cards |
| Reports/print | `/api/reports`, `/api/documents/send`, `/api/history`, `/api/duplicates` | parents/students restricted to their own data |
| Operations | `/api/campus`, `/api/frontdesk`, `/api/notices`, `/api/messages`, `/api/homework`, `/api/elearning`, `/api/learning`, `/api/visual-lessons` | |
| Website | `/api/site/*` | admissions, applicants, careers; public by design |
| Public/share | `/api/public/*`, `/api/challan/[token]`, `/api/share/[token]` | signed, expiring links |
| Portal/AI | `/api/portal/*`, `/api/assistant/*`, `/api/ai`, `/api/chat`, `/api/platform` | |
| Settings | `/api/settings/*` | profile, logo, signature, network, options, backup, reset |

## Authoritative list

The list above is a map, not a contract. To enumerate every route:

```powershell
Get-ChildItem -Recurse -Filter route.ts src/app/api | ForEach-Object {
  $_.FullName.Replace((Get-Location).Path + '\', '')
}
```

## Conventions

- `GET` reads, `POST` creates, `PUT/PATCH` updates, `DELETE` removes.
- Request bodies are validated with Zod in controllers; validation errors return 400.
- Auth failures return 401; permission failures return 403; duplicates return 409.
- Success responses are JSON via `jsonOk`/`jsonError` from `src/backend/lib/http.ts`.
- Shared links (`challanLink.ts`) are HMAC-signed and expire after 30 days.
