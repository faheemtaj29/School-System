import { TranscriptPrint } from "@/components/print/TranscriptPrint";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function Page({ searchParams }: Props) {
  const q = await searchParams;
  return <TranscriptPrint studentId={one(q.student)} />;
}
