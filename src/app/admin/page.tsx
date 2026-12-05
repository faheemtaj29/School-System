import { redirect } from "next/navigation";

// This is an authenticated app alias; resolve it at request time instead of
// asking the static exporter to render a redirect page.
export const dynamic = "force-dynamic";

export default function AdminPage() {
  redirect("/dashboard");
}
