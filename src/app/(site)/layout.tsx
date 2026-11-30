import Link from "next/link";
import { ReactNode } from "react";
import { siteService } from "@/backend/services/site.service";
import { chatService } from "@/backend/services/chat.service";
import { SiteChat } from "@/components/SiteChat";

export const dynamic = "force-dynamic";

const links = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Courses" },
  { href: "/admissions", label: "Admissions" },
  { href: "/careers", label: "Careers" },
  { href: "/contact", label: "Contact" },
];

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { content, contact, branches, logoUrl } = await siteService.publicData();
  const chat = await chatService.info();

  return (
    <div className="site" data-layout={content.layout || "classic"}>
      {contact.phone || contact.email || contact.address ? <div className="site-contact-strip">
        <div className="site-contact-inner">
          {contact.address ? <span className="site-contact-address">{contact.address}</span> : null}
          {contact.phone ? <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a> : null}
          {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null}
        </div>
      </div> : null}
      <header className="site-nav">
        <Link href="/" className="site-brand">
          <span className="site-badge">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" />
            ) : (
              content.brandName.trim().charAt(0).toUpperCase() || "S"
            )}
          </span>
          <span className="site-brand-copy">
            <strong className="site-brand-name">{content.brandName}</strong>
            <small>{content.tagline}</small>
          </span>
        </Link>
        <nav className="site-links">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="site-nav-actions">
          <Link href="/admissions" className="site-btn">
            {content.heroCtaLabel}
          </Link>
          <Link href="/login" className="site-btn ghost">
            Portal Login
          </Link>
        </div>
        <details className="site-mobile-menu">
          <summary aria-label="Open navigation menu"><span aria-hidden="true">☰</span> Menu</summary>
          <nav aria-label="Mobile navigation">
            {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
            <Link href="/login">Portal Login</Link>
            <Link href="/admissions" className="site-mobile-apply">{content.heroCtaLabel}</Link>
          </nav>
        </details>
      </header>

      <main>{children}</main>

      <footer className="site-footer">
        <div className="site-foot-grid">
          <div>
            <h4>{content.brandName}</h4>
            <p>{content.tagline}</p>
            <Link href="/admissions" className="site-foot-action">Explore admissions <span aria-hidden="true">↗</span></Link>
          </div>
          <div>
            <h4>Campuses</h4>
            {branches.map((b: { code: string; name: string; address?: string }) => (
              <p key={b.code}>
                {b.name}
                {b.address && b.address.trim() !== contact.address ? ` — ${b.address}` : ""}
              </p>
            ))}
          </div>
          <div>
            <h4>Contact</h4>
            {contact.address ? <p>{contact.address}</p> : null}
            {contact.phone ? <p><a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a></p> : null}
            {contact.email ? <p><a href={`mailto:${contact.email}`}>{contact.email}</a></p> : null}
            {content.facebook ? (
              <p>
                <a href={content.facebook} target="_blank" rel="noreferrer">
                  Facebook
                </a>
              </p>
            ) : null}
            {(["instagram", "youtube", "linkedin", "whatsapp"] as const).map((key) => content[key] ? (
              <p key={key}><a href={content[key]} target="_blank" rel="noreferrer">{key[0].toUpperCase() + key.slice(1)}</a></p>
            ) : null)}
          </div>
        </div>
        <div className="site-copy">
          <span>© {new Date().getFullYear()} {content.brandName}</span>
          <span>Learning without limits</span>
        </div>
      </footer>
      <SiteChat whatsapp={chat.whatsapp} brandName={chat.brandName} />
    </div>
  );
}
