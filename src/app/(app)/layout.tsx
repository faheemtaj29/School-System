import { redirect } from "next/navigation";
import { getSession } from "@/backend/lib/cookies";
import { AppShell } from "@/components/AppShell";
import { liveAccess } from "@/backend/services/accessRole.service";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieSession = await getSession();
  const session = cookieSession ? await liveAccess(cookieSession) : null;
  if (!session) redirect("/login");

  return <AppShell user={session}>{children}</AppShell>;
}
