import { AccountingStatementPrintPage } from "@/components/print/AccountingStatementPrint";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const input = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["type", "branch", "from", "to"]) {
    const value = input[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  return <AccountingStatementPrintPage query={params.toString()} />;
}
