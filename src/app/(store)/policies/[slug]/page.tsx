import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { getShopInfo } from '@/lib/catalog/data';
import { summariseDelivery, whatsappHref } from '@/lib/catalog/delivery';
import { formatTaka } from '@/lib/money';
import { POLICY_PAGES } from '@/lib/policies';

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
 * Delivery, return, privacy and terms pages (FR-20). The shop's own wording is still to come
 * (Q-26, A-95); until then each page says so and shows how to reach the shop. The delivery page
 * already lists the live delivery fees.
 */
export default function PolicyPage({ params }: PageProps<'/policies/[slug]'>) {
  return (
    <main className="wrap sec" style={{ maxWidth: 880 }}>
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
  return (
    <article style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <h1 className="disp" style={{ margin: 0, fontSize: 'clamp(48px, 6vw, 88px)' }}>
        {page.title}
      </h1>
      {page.slug === 'delivery' && info ? (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p>
            We deliver across Bangladesh and you pay cash to the courier when the parcel arrives.
          </p>
          <ul>
            {summariseDelivery(info).map((line) => (
              <li key={line.label}>
                {line.label}: {formatTaka(line.fee)}
              </li>
            ))}
          </ul>
          {info.freeDeliveryThreshold !== null ? (
            <p>Delivery is free on orders of {formatTaka(info.freeDeliveryThreshold)} or more.</p>
          ) : null}
        </section>
      ) : null}
      <p className="szhint" style={{ fontSize: 15 }}>
        The shop’s full {page.title.toLowerCase()} will be published here soon.
        {info?.contactPhone || info?.contactEmail || whatsapp
          ? ' Until then, please contact us with any question.'
          : ''}
      </p>
      <ul style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {whatsapp ? (
          <li>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </li>
        ) : null}
        {info?.contactPhone ? <li>Phone: {info.contactPhone}</li> : null}
        {info?.contactEmail ? <li>Email: {info.contactEmail}</li> : null}
      </ul>
    </article>
  );
}
