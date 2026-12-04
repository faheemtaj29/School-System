import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, COOKIE_NAME } from "@/backend/lib/session";
import { canOpenPage } from "@/lib/access";
import { isPublicRequestPath } from "@/lib/public-request-path";
import { liveAccess } from "@/backend/services/accessRole.service";

/** Public marketing website + auth screens. */
const publicPaths = [
  "/",
  "/login",
  "/setup",
  // Password reset from a "Forgot password?" request or a link the office sent.
  "/forgot-password",
  "/reset-password",
  "/courses",
  "/admissions",
  "/about",
  "/contact",
  // A fee challan opened from a signed WhatsApp/SMS link.
  "/challan",
  // A result card or date sheet opened from a signed link.
  "/share",
];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isPublicRequestPath(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  const cookieSession = token ? await verifySessionToken(token) : null;
  const session = cookieSession ? await liveAccess(cookieSession) : null;
  const isPublic = publicPaths.some((p) =>
    p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)
  );

  if (!session && !isPublic) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (session && pathname.startsWith("/uploads/")) {
    const url = req.nextUrl.clone();
    url.pathname = `/api/uploads/files${pathname.slice("/uploads".length)}`;
    return NextResponse.rewrite(url);
  }

  if (session && (pathname === "/login" || pathname === "/setup")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  if (session && !pathname.startsWith("/api/") && !canOpenPage(session.role, pathname, session.permissions, session.accessRoleKey)) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
