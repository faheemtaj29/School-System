/**
 * Page route access by role. Used by proxy + documentation of the multi-portal map.
 */
export const ADMIN_PAGES = [
  "/teachers",
  "/staff",
  "/website",
  "/settings",
  "/accounting",
];

/** Finance / ops — admin + campus staff */
export const OPS_PAGES = ["/fees", "/inventory", "/hr", "/campus", "/approvals", "/frontdesk", "/chat"];

/** Teaching academics — admin + teacher */
export const ACADEMIC_PAGES = [
  "/students",
  "/classes",
  "/subjects",
  "/attendance",
  "/homework",
  "/exams",
  "/academics",
  "/reports",
  "/campus",
  "/approvals",
];

/** Everyone signed in */
export const SHARED_PAGES = ["/dashboard", "/distance-learning", "/notices", "/print", "/challan", "/share", "/account"];

export function canOpenPage(role: string, pathname: string, permissions?: string[], accessRoleKey?: string) {
  pathname = pathname.split("?")[0];
  if (accessRoleKey) {
    const granted = new Set(permissions || []);
    if (["/dashboard", "/account", "/help"].includes(pathname)) return true;
    if (pathname === "/accounting" || pathname.startsWith("/accounting/")) return granted.has("accounting.read");
    if (pathname === "/website" || pathname.startsWith("/website/")) return granted.has("admissions.read");
    if (pathname === "/students" || pathname.startsWith("/students/") || pathname === "/classes") return granted.has("students.read");
    if (pathname === "/fees" || pathname.startsWith("/fees/")) return granted.has("fees.read");
    if (pathname.startsWith("/print/")) {
      if (["/print/accounting-statement", "/print/general-ledger", "/print/ledger", "/print/voucher"].includes(pathname)) return granted.has("accounting.read");
      if (["/print/fee-challans", "/print/fee-collections", "/print/fee-receipt", "/print/family-ledger"].includes(pathname)) return granted.has("fees.read");
      if (pathname === "/print/student-ledger") return granted.has("students.read");
    }
    return false;
  }
  const normalizedRole = (role || "").toLowerCase();
  const hit = (paths: string[]) =>
    paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (hit(SHARED_PAGES)) return true;
  if (normalizedRole === "admin") return true;

  if (normalizedRole === "teacher") {
    if (hit(ACADEMIC_PAGES)) return true;
    if (pathname === "/hr" || pathname.startsWith("/hr/")) return true;
    // A teacher's own profile (salary, tax certificate, classes).
    if (pathname === "/teachers/me") return true;
    // Telling parents about absences.
    if (pathname === "/messages") return true;
    return false;
  }

  if (normalizedRole === "staff") {
    if (hit(OPS_PAGES.filter((p) => p !== "/hr"))) return true;
    if (pathname === "/fees" || pathname.startsWith("/fees/")) return true;
    if (pathname === "/inventory" || pathname.startsWith("/inventory/")) return true;
    if (pathname === "/approvals" || pathname.startsWith("/approvals/")) return true;
    if (pathname === "/messages") return true;
    return false;
  }

  if (normalizedRole === "student" || normalizedRole === "parent") {
    if (pathname === "/portal" || pathname.startsWith("/portal/")) return true;
    if (pathname === "/homework") return true;
    if (pathname === "/fees" || pathname.startsWith("/fees/")) return true;
    if (pathname === "/reports" || pathname.startsWith("/reports/")) return true;
    return false;
  }

  return false;
}
