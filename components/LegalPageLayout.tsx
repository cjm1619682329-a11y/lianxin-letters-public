import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export interface LegalSection {
  title: string;
  description?: string;
  items: string[];
}

interface LegalAction {
  href: string;
  label: string;
}

interface LegalHighlight {
  label: string;
  tone?: "green" | "gold" | "stone";
}

interface LegalPageLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  sections: LegalSection[];
  actions: LegalAction[];
  highlights: LegalHighlight[];
  closingTitle: string;
  closingDescription: string;
  notice?: string;
}

function highlightClass(tone: LegalHighlight["tone"]): string {
  if (tone === "gold") return "legal-highlight legal-highlight-gold";
  if (tone === "stone") return "legal-highlight legal-highlight-stone";
  return "legal-highlight legal-highlight-green";
}

export function LegalPageLayout({
  eyebrow,
  title,
  description,
  sections,
  actions,
  highlights,
  closingTitle,
  closingDescription,
  notice
}: LegalPageLayoutProps) {
  return (
    <div className="legal-page">
      <style>{`
        .legal-page {
          min-height: 100vh;
          color: #20312b;
          background:
            radial-gradient(circle at 16% 8%, rgba(252, 211, 77, 0.30), transparent 30rem),
            radial-gradient(circle at 88% 18%, rgba(110, 231, 183, 0.22), transparent 28rem),
            linear-gradient(135deg, #f0f8f2 0%, #fff8ed 52%, #f7fbf8 100%);
        }

        .legal-main {
          width: min(100% - 32px, 1040px);
          margin: 0 auto;
          padding: 40px 0 48px;
        }

        .legal-hero,
        .legal-card,
        .legal-closing,
        .legal-notice {
          border: 1px solid rgba(209, 250, 229, 0.95);
          background: rgba(255, 255, 255, 0.90);
          border-radius: 28px;
          box-shadow: 0 18px 56px rgba(32, 49, 43, 0.10);
          backdrop-filter: blur(12px);
        }

        .legal-hero {
          padding: 28px;
          border-color: rgba(255, 255, 255, 0.88);
          background:
            linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(255, 248, 235, 0.86)),
            rgba(255, 255, 255, 0.92);
        }

        .legal-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
        }

        .legal-nav {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 10px;
        }

        .legal-nav-link {
          display: inline-flex;
          min-height: 38px;
          align-items: center;
          justify-content: center;
          border-radius: 999px;
          border: 1px solid #d1fae5;
          background: rgba(255, 255, 255, 0.92);
          padding: 8px 15px;
          color: #2f6f5e;
          font-size: 14px;
          font-weight: 600;
          box-shadow: 0 6px 18px rgba(32, 49, 43, 0.06);
          transition: background 160ms ease, color 160ms ease, transform 160ms ease;
        }

        .legal-nav-link:hover {
          background: #edf7f4;
          color: #20312b;
          transform: translateY(-1px);
        }

        .legal-hero-body {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 320px;
          gap: 28px;
          align-items: end;
          margin-top: 34px;
        }

        .legal-eyebrow {
          color: #2f6f5e;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.26em;
          text-transform: uppercase;
        }

        .legal-title {
          margin: 12px 0 0;
          color: #064e3b;
          font-size: clamp(36px, 6vw, 56px);
          line-height: 1.08;
          font-weight: 750;
          letter-spacing: 0;
        }

        .legal-description {
          max-width: 680px;
          margin: 18px 0 0;
          color: #44403c;
          font-size: 16px;
          line-height: 1.9;
        }

        .legal-highlight-box {
          border: 1px solid #a7f3d0;
          background: rgba(236, 253, 245, 0.78);
          border-radius: 24px;
          padding: 18px;
          box-shadow: inset 0 1px 12px rgba(47, 111, 94, 0.08);
        }

        .legal-highlight-title {
          margin: 0;
          color: #064e3b;
          font-size: 14px;
          font-weight: 750;
        }

        .legal-highlight-list {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 12px;
        }

        .legal-highlight {
          display: inline-flex;
          align-items: center;
          border-radius: 999px;
          border: 1px solid transparent;
          padding: 7px 12px;
          font-size: 12px;
          font-weight: 650;
          line-height: 1.35;
        }

        .legal-highlight-green {
          border-color: #a7f3d0;
          background: #ecfdf5;
          color: #065f46;
        }

        .legal-highlight-gold {
          border-color: #fde68a;
          background: #fffbeb;
          color: #92400e;
        }

        .legal-highlight-stone {
          border-color: #e7e5e4;
          background: #fafaf9;
          color: #44403c;
        }

        .legal-sections {
          display: grid;
          gap: 16px;
          margin-top: 24px;
        }

        .legal-card {
          padding: 24px;
          border-color: rgba(255, 255, 255, 0.95);
        }

        .legal-card-inner {
          display: grid;
          grid-template-columns: 44px minmax(0, 1fr);
          gap: 18px;
        }

        .legal-index {
          display: inline-flex;
          width: 44px;
          height: 44px;
          align-items: center;
          justify-content: center;
          border-radius: 18px;
          background: #edf7f4;
          color: #2f6f5e;
          font-size: 14px;
          font-weight: 800;
        }

        .legal-section-title {
          margin: 0;
          color: #064e3b;
          font-size: 21px;
          line-height: 1.35;
          font-weight: 750;
          letter-spacing: 0;
        }

        .legal-section-description {
          margin: 9px 0 0;
          color: #57534e;
          font-size: 14px;
          line-height: 1.9;
        }

        .legal-list {
          display: grid;
          gap: 10px;
          margin: 16px 0 0;
          padding: 0;
          list-style: none;
          color: #44403c;
          font-size: 14px;
          line-height: 1.9;
        }

        .legal-list-item {
          display: grid;
          grid-template-columns: 10px minmax(0, 1fr);
          gap: 12px;
          align-items: start;
        }

        .legal-dot {
          width: 8px;
          height: 8px;
          margin-top: 10px;
          border-radius: 999px;
          background: #4e9f9a;
        }

        .legal-closing,
        .legal-notice {
          margin-top: 18px;
          padding: 24px;
        }

        .legal-closing {
          background: rgba(237, 247, 244, 0.92);
          border-color: #a7f3d0;
        }

        .legal-notice {
          background: rgba(255, 251, 235, 0.94);
          border-color: #fde68a;
        }

        .legal-closing h2 {
          margin: 0;
          color: #064e3b;
          font-size: 18px;
          font-weight: 750;
        }

        .legal-closing p,
        .legal-notice p {
          margin: 10px 0 0;
          color: #44403c;
          font-size: 14px;
          line-height: 1.9;
        }

        .legal-notice p {
          color: #92400e;
          font-weight: 600;
        }

        @media (max-width: 820px) {
          .legal-main {
            width: min(100% - 24px, 1040px);
            padding: 24px 0 36px;
          }

          .legal-hero {
            padding: 20px;
            border-radius: 24px;
          }

          .legal-topbar {
            align-items: flex-start;
            flex-direction: column;
          }

          .legal-nav {
            justify-content: flex-start;
          }

          .legal-hero-body {
            grid-template-columns: 1fr;
            gap: 20px;
            margin-top: 28px;
          }

          .legal-card {
            padding: 18px;
            border-radius: 22px;
          }

          .legal-card-inner {
            grid-template-columns: 1fr;
            gap: 12px;
          }
        }
      `}</style>
      <main className="legal-main">
        <section className="legal-hero">
          <div className="legal-topbar">
            <Logo />
            <nav className="legal-nav" aria-label="页面导航">
              {actions.map((action) => (
                <Link key={action.href} href={action.href} className="legal-nav-link">
                  {action.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="legal-hero-body">
            <div>
              <p className="legal-eyebrow">{eyebrow}</p>
              <h1 className="legal-title">{title}</h1>
              <p className="legal-description">{description}</p>
            </div>
            <aside className="legal-highlight-box" aria-label="重点边界">
              <p className="legal-highlight-title">重点边界</p>
              <div className="legal-highlight-list">
                {highlights.map((highlight) => (
                  <span key={highlight.label} className={highlightClass(highlight.tone)}>
                    {highlight.label}
                  </span>
                ))}
              </div>
            </aside>
          </div>
        </section>

        <div className="legal-sections">
          {sections.map((section, index) => (
            <article key={section.title} className="legal-card">
              <div className="legal-card-inner">
                <div className="legal-index">{String(index + 1).padStart(2, "0")}</div>
                <div>
                  <h2 className="legal-section-title">{section.title}</h2>
                  {section.description ? <p className="legal-section-description">{section.description}</p> : null}
                  <ul className="legal-list">
                    {section.items.map((item) => (
                      <li key={item} className="legal-list-item">
                        <span className="legal-dot" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>

        <section className="legal-closing">
          <h2>{closingTitle}</h2>
          <p>{closingDescription}</p>
        </section>

        {notice ? (
          <section className="legal-notice">
            <p>{notice}</p>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}