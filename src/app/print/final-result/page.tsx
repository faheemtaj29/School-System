import { FinalResultPrint } from "@/components/print/ExamPrints";
import { FinalResultCardsPrint } from "@/components/print/FinalResultCards";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

export default async function Page({ searchParams }: Props) {
  const q = await searchParams;
  // view=cards: one detailed card per student (term-wise marks); default: the class sheet.
  if (one(q.view) === "cards") {
    return <FinalResultCardsPrint year={one(q.year)} classId={one(q.classId)} studentId={one(q.student) || undefined} />;
  }
  return <FinalResultPrint year={one(q.year)} classId={one(q.classId)} />;
}
