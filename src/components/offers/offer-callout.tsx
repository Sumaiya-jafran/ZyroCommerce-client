import Link from 'next/link';

import { offerHowTo, offerLabel, type OfferSummary } from '@/lib/offers';

import { Countdown } from './countdown';

/** The product page's note about its live offer, with the end countdown (FR-R2-03). */
export function OfferCallout({ offer }: { offer: OfferSummary }) {
  return (
    <section
      aria-label="Offer"
      className="flex flex-col gap-1 rounded-lg border border-emerald-700/30 bg-emerald-50 p-3 text-sm text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50"
    >
      <p className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-emerald-800 px-2 py-0.5 text-xs font-semibold text-white">
          {offerLabel(offer)}
        </span>
        <Link href={`/offers/${offer.slug}`} className="font-medium hover:underline">
          {offer.title}
        </Link>
        <Countdown endsAt={offer.endsAt} className="ml-auto font-mono text-xs tabular-nums" />
      </p>
      <p>{offerHowTo(offer)} The discount shows in your cart.</p>
    </section>
  );
}
