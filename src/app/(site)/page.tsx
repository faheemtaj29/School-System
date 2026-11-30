import Link from "next/link";
import { siteService } from "@/backend/services/site.service";
import HomeSlider from "@/components/HomeSlider";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { content, courses, branches, currency, publicStats } = await siteService.publicData();
  const slides = content.slides?.filter((slide: { imageUrl: string; title: string }) => slide.imageUrl && slide.title)
    .map((slide: { imageUrl: string; title: string; subtitle?: string; credit?: string }) => ({
      imageUrl: String(slide.imageUrl),
      title: String(slide.title),
      subtitle: slide.subtitle ? String(slide.subtitle) : undefined,
      credit: slide.credit ? String(slide.credit) : undefined,
    })) || [];
  const photos = slides.length ? slides : [
    { imageUrl: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1400&q=85", title: "Learning together", subtitle: "A glimpse of the learning experience", credit: "Illustrative photo: Quilia / Unsplash" },
    { imageUrl: "https://images.unsplash.com/photo-1743834147172-37c12011b321?auto=format&fit=crop&w=1400&q=85", title: "Technology in the classroom", subtitle: "Explore on-campus and online programs", credit: "Illustrative photo: Gaurav Tiwari / Unsplash" },
  ];

  return (
    <>
      <section className="site-hero">
        <div className="site-hero-text">
          <span className="site-kicker">{content.tagline}</span>
          <h1>{content.heroTitle}</h1>
          <p>{content.heroSubtitle}</p>
          <div className="site-hero-actions">
            <Link href="/admissions" className="site-btn">
              {content.heroCtaLabel}
            </Link>
            <Link href="/courses" className="site-btn ghost">
              Browse Courses
            </Link>
            <Link href="/careers" className="site-btn ghost">
              Careers
            </Link>
          </div>
          <span className="site-hero-note">On campus · Online · Every step of the way</span>
        </div>
        <HomeSlider slides={photos} />
      </section>
      <section className="site-action-strip" aria-label="Quick links">
        <div className="site-action-strip-inner">
          <Link href="/admissions"><span>01</span><b>Apply for admission</b><small>Start your school journey</small></Link>
          <Link href="/courses"><span>02</span><b>Explore programs</b><small>Campus and distance learning</small></Link>
          <Link href="/careers"><span>03</span><b>Join our team</b><small>View current vacancies</small></Link>
          <Link href="/login"><span>04</span><b>Portal login</b><small>Students, parents and staff</small></Link>
        </div>
      </section>
      <section className="site-stats-band" aria-label="School at a glance">
        <div className="site-stats">
          {publicStats.map((s: { title: string; text?: string }) => (
            <div className="site-stat" key={s.title + s.text}>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="site-section site-story">
        <div className="site-story-copy">
          <span className="site-section-eyebrow">A place to grow</span>
          <h2>{content.aboutTitle}</h2>
          <p className="site-lead">{content.aboutBody}</p>
          <div className="site-feature-list">
            {content.features.map((f: { title: string; text?: string }, index: number) => (
              <div className="site-feature" key={f.title}>
                <span className="site-feature-index">{String(index + 1).padStart(2, "0")}</span>
                <div><h3>{f.title}</h3><p>{f.text}</p></div>
              </div>
            ))}
          </div>
        </div>
        <div className="site-story-visual">
          {/* Admins can supply their own image URLs, so the host is not fixed at build time. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[Math.min(1, photos.length - 1)].imageUrl} alt={photos[Math.min(1, photos.length - 1)].title} loading="lazy" />
          <div className="site-story-visual-label">
            <span>LEARNING AT {content.brandName.toUpperCase()}</span>
            <strong>Room to discover. Support to succeed.</strong>
          </div>
          {photos[Math.min(1, photos.length - 1)].credit ? <small>{photos[Math.min(1, photos.length - 1)].credit}</small> : null}
        </div>
      </section>

      {branches.length ? <section className="site-campus-band">
        <div className="site-section site-campus-section">
          <div className="site-section-heading">
            <div><span className="site-section-eyebrow">Find your place</span><h2>Our campuses</h2></div>
            <p>Choose the campus that feels right for your family.</p>
          </div>
          <div className="site-cards site-campus-cards">
            {branches.map((b: { code: string; name: string; address?: string; phone?: string }, index: number) => (
              <div className="site-card site-campus-card" key={b.code}>
                <span className="site-card-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="site-section-eyebrow">Campus · {b.code}</span>
                <h3>{b.name}</h3>
                <p>{b.address || "Campus address coming soon"}</p>
                {b.phone ? <p className="site-mono">{b.phone}</p> : null}
                <Link href={`/admissions?branch=${encodeURIComponent(b.code)}`} className="site-link">Apply to this campus <span aria-hidden="true">↗</span></Link>
              </div>
            ))}
          </div>
        </div>
      </section> : null}

      {courses.length ? (
        <section className="site-section site-programs-section">
          <div className="site-section-heading">
            <div><span className="site-section-eyebrow">Explore your next step</span><h2>Popular programs</h2></div>
            <p>Learning paths for different goals, on campus and online.</p>
          </div>
          <div className="site-cards site-program-cards">
            {courses.slice(0, 6).map((c: {
              _id: string;
              code: string;
              title: string;
              description?: string;
              level: string;
              mode: string;
              fee: number;
              durationWeeks: number;
            }, index: number) => (
              <div className="site-card site-program-card" key={c._id}>
                <div className="site-program-top"><span className="site-tag">{c.level} · {c.mode}</span><span className="site-card-number">{String(index + 1).padStart(2, "0")}</span></div>
                <h3>{c.title}</h3>
                <p>{c.description || `${c.durationWeeks} weeks program`}</p>
                <div className="site-program-bottom"><span>{c.durationWeeks} weeks <b>·</b> {currency} {c.fee.toLocaleString()}</span><Link href={`/admissions?course=${encodeURIComponent(c._id)}`} className="site-link">Explore program <span aria-hidden="true">↗</span></Link></div>
              </div>
            ))}
          </div>
          <div className="site-section-end"><Link href="/courses" className="site-btn ghost">View all programs <span aria-hidden="true">↗</span></Link></div>
        </section>
      ) : null}

      <section className="site-cta">
        <div className="site-cta-inner">
          <div><span className="site-section-eyebrow">Your journey begins here</span><h2>{content.admissionsTitle}</h2><p>{content.admissionsBody}</p></div>
          <Link href="/admissions" className="site-btn light">{content.heroCtaLabel} <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <section className="site-section site-trust-section">
        <div className="site-section-heading"><div><span className="site-section-eyebrow">Always connected</span><h2>Everything families need, in one place</h2></div><p>Admissions, course discovery, school communication and secure portal access remain clear on every device.</p></div>
        <div className="site-trust-grid"><div><strong>01</strong><h3>Clear admissions</h3><p>Apply online, track the next step and receive official fee information.</p></div><div><strong>02</strong><h3>Learning visibility</h3><p>Students and parents can access attendance, results, fees and notices from the portal.</p></div><div><strong>03</strong><h3>Better recruitment</h3><p>Professionals can view published vacancies and apply to the right role securely.</p></div></div>
      </section>
    </>
  );
}
