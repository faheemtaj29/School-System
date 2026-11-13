import Link from "next/link";
import { siteService } from "@/backend/services/site.service";

export const dynamic = "force-dynamic";

type PublicCourse = {
  _id: string;
  code: string;
  title: string;
  description?: string;
  level: string;
  mode: string;
  fee: number;
  durationWeeks: number;
  branchCode?: string;
};

export default async function CoursesPage() {
  const { courses, currency, content } = await siteService.publicData();

  return (
    <section className="site-section site-page-section">
      <div className="site-page-intro"><span className="site-section-eyebrow">{content.tagline}</span>
        <h2>Courses & programs</h2>
        <p className="site-lead">Study on campus or through distance learning with live and recorded lectures.</p>
      </div>

      {!courses.length ? (
        <div className="site-card">
          <h3>No open courses right now</h3>
          <p>Please check back soon or contact the admissions office.</p>
        </div>
      ) : (
        <div className="site-cards site-program-cards">
          {courses.map((c: PublicCourse, index: number) => (
            <div className="site-card site-program-card" key={c._id}>
              <div className="site-program-top"><span className="site-tag">{c.level} · {c.mode}</span><span className="site-card-number">{String(index + 1).padStart(2, "0")}</span></div>
              <h3>{c.title}</h3>
              <p>{c.description || "Detailed outline available from the admissions office."}</p>
              <div className="site-program-bottom"><span>{c.code} · {c.durationWeeks} weeks · {currency} {c.fee.toLocaleString()}{c.branchCode ? ` · ${c.branchCode}` : ""}</span>
                <Link href={`/admissions?course=${encodeURIComponent(c._id)}`} className="site-link">Apply for this course <span aria-hidden="true">↗</span></Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
