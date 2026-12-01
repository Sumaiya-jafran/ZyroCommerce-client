import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { WhatsAppIcon } from '@/components/home/icons';
import { Crumbs, PageHead } from '@/components/store/page-head';
import { getShopInfo } from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';
import { POLICY_PAGES, policySections, type PolicySlug } from '@/lib/policies';
import { cn } from '@/lib/utils';

export function generateStaticParams() {
  return POLICY_PAGES.map((p) => ({ slug: p.slug }));
}

const find = (slug: string) => POLICY_PAGES.find((p) => p.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<'/policies/[slug]'>): Promise<Metadata> {
  const page = find((await params).slug);
  return page
    ? { title: page.title, alternates: { canonical: `/policies/${page.slug}` } }
    : { title: 'Page not found', robots: { index: false } };
}

/**
 * Delivery, return, privacy and terms pages (FR-20, design J-Policy). The wording is the design's
 * template with live shop data filled in; highlighted text is still for the shop owner to confirm
 * (Q-26, A-95, A-104).
 */
export default function PolicyPage({ params }: PageProps<'/policies/[slug]'>) {
  return (
    <main className="wrap page">
      <Suspense fallback={null}>
        <PolicyBody params={params} />
      </Suspense>
    </main>
  );
}

async function PolicyBody({ params }: { params: Promise<{ slug: string }> }) {
  const page = find((await params).slug);
  if (!page) notFound();
  await connection();
  const info = await getShopInfo().catch(() => null);
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    `Hi, I have a question about your ${page.title.toLowerCase()}.`,
  );
  const sections = policySections(page.slug as PolicySlug, info);

  return (
    <>
      <Crumbs trail={[{ href: '/', label: 'Home' }, { label: 'Policies' }]} current={page.short} />
      <PageHead
        title={page.title}
        sub={
          <span className="upd">
            Last updated <span className="ph">[date]</span>
          </span>
        }
      />
      <div className="pol2">
        <nav className="pol-nav" aria-label="Policies">
          {POLICY_PAGES.map((p) => (
            <Link
              key={p.slug}
              href={`/policies/${p.slug}`}
              className={cn(p.slug === page.slug && 'is-on')}
              aria-current={p.slug === page.slug ? 'page' : undefined}
            >
              {p.short}
              <span aria-hidden="true">→</span>
            </Link>
          ))}
          {whatsapp ? (
            <a
              href={whatsapp}
              className="wa-btn"
              style={{ marginTop: 10 }}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={18} />
              Questions? WhatsApp us
            </a>
          ) : null}
        </nav>
        <article className="prose">
          <div className="notice warn" style={{ marginBottom: 12 }}>
            <div>
              <strong>Template.</strong> Highlighted text is a placeholder the shop owner must
              confirm before launch.
            </div>
          </div>
          <nav className="toc" aria-label="On this page">
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.heading}
              </a>
            ))}
          </nav>
          {sections.map((s) => (
            <section key={s.id}>
              <h2 id={s.id}>{s.heading}</h2>
              <p>
                {s.parts.map((part, i) =>
                  part.placeholder ? (
                    <span key={i} className="ph">
                      {part.text}
                    </span>
                  ) : (
                    <span key={i}>{part.text}</span>
                  ),
                )}
              </p>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
