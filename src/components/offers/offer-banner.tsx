import Image from 'next/image';
import Link from 'next/link';

import { skipOptimiser } from '@/components/catalog/product-image';
import { offerLabel, type PublicOffer } from '@/lib/offers';
import { cn } from '@/lib/utils';

import { Countdown } from './countdown';

/**
 * An offer's banner card: label, title, end countdown and its image (FR-R2-03). Without an
 * uploaded banner it shows the offer's label large instead. `as="hero"` is the offer page's top.
 */
export function OfferBanner({
  offer,
  as = 'card',
  priority = false,
  state = 'LIVE',
}: {
  offer: PublicOffer;
  as?: 'card' | 'hero';
  priority?: boolean;
  state?: 'UPCOMING' | 'LIVE' | 'ENDED';
}) {
  const Title = as === 'hero' ? 'h1' : 'h3';
  return (
    <article className={cn('ofb', as === 'hero' && 'ofb-hero', offer.banner && 'has-img')}>
      <div className="ofb-copy">
        <span className="ofb-tag">{offerLabel(offer)}</span>
        <Title className="disp ofb-title">{offer.title}</Title>
        {offer.description ? <p className="ofb-desc">{offer.description}</p> : null}
        {state === 'LIVE' ? (
          <Countdown endsAt={offer.endsAt} boxed label="Offer ends in" className="ofb-cd" />
        ) : state === 'UPCOMING' ? (
          <Countdown endsAt={offer.startsAt} boxed label="Starts in" className="ofb-cd" />
        ) : (
          <p className="ofb-ended">This offer has ended.</p>
        )}
        {as === 'card' ? (
          <Link href={`/offers/${offer.slug}`} className="btn ofb-cta">
            Shop the offer
          </Link>
        ) : null}
      </div>
      <div className="ofb-art" aria-hidden={offer.banner ? undefined : true}>
        {offer.banner ? (
          <Image
            src={offer.banner.url}
            alt={offer.banner.altText}
            width={offer.banner.width}
            height={offer.banner.height}
            sizes={
              as === 'hero' ? '(max-width: 900px) 100vw, 60vw' : '(max-width: 900px) 100vw, 50vw'
            }
            priority={priority}
            unoptimized={skipOptimiser(offer.banner.url)}
          />
        ) : (
          <span className="disp ofb-big">{offerLabel(offer)}</span>
        )}
      </div>
    </article>
  );
}

/** Homepage band with the offers chosen for the homepage. */
export function OffersBand({ offers }: { offers: PublicOffer[] }) {
  const shown = offers.filter((o) => o.showOnHomepage);
  if (shown.length === 0) return null;
  return (
    <section className="wrap ofb-band" aria-labelledby="offers-h">
      <h2 id="offers-h" className="sr-only">
        Current offers
      </h2>
      <div className={cn('ofb-list', shown.length > 1 && 'is-many')}>
        {shown.map((offer, i) => (
          <OfferBanner key={offer.slug} offer={offer} priority={i === 0} />
        ))}
      </div>
    </section>
  );
}
