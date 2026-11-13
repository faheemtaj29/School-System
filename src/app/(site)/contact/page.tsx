import Link from "next/link";
import { siteService } from "@/backend/services/site.service";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const { content, contact, branches } = await siteService.publicData();

  return (
    <section className="site-section site-page-section">
      <div className="site-page-intro"><span className="site-section-eyebrow">{content.tagline}</span>
        <h2>{content.contactTitle}</h2>
        <p className="site-lead">{content.contactBody}</p>
      </div>

      <div className="site-contact-grid">
        {contact.phone || contact.email || contact.address || content.facebook || content.instagram || content.youtube || content.linkedin || content.whatsapp ? (
          <div className="site-contact-panel">
            <span className="site-section-eyebrow">We are here to help</span>
            <h3>Head office</h3>
            {contact.address ? <div className="site-contact-detail"><span>Visit us</span><p>{contact.address}</p></div> : null}
            {contact.phone ? <div className="site-contact-detail"><span>Call us</span><a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a></div> : null}
            {contact.email ? <div className="site-contact-detail"><span>Email us</span><a href={`mailto:${contact.email}`}>{contact.email}</a></div> : null}
            <div className="site-social-links">
              {(["facebook", "instagram", "youtube", "linkedin", "whatsapp"] as const).map((key) => content[key] ? <a key={key} href={content[key]} target="_blank" rel="noreferrer">{key[0].toUpperCase() + key.slice(1)}</a> : null)}
            </div>
          </div>
        ) : null}

        {branches.filter((b: { address?: string; phone?: string }) => b.address?.trim() !== contact.address || b.phone?.trim() !== contact.phone).map((b: { code: string; name: string; address?: string; phone?: string }) => (
          <div className="site-contact-panel" key={b.code}>
            <span className="site-section-eyebrow">Campus · {b.code}</span>
            <h3>{b.name}</h3>
            <p>{b.address || "Address coming soon"}</p>
            {b.phone ? <p><a href={`tel:${b.phone.replace(/[^+\d]/g, "")}`}>{b.phone}</a></p> : null}
          </div>
        ))}
        <div className="site-contact-help">
          <span className="site-section-eyebrow">Start here</span>
          <h3>Ready to join us?</h3>
          <p>Explore the available programs and send your application online.</p>
          <Link href="/admissions" className="site-btn light">Apply for admission <span aria-hidden="true">↗</span></Link>
          <Link href="/courses" className="site-contact-secondary">Browse programs →</Link>
        </div>
      </div>
    </section>
  );
}
