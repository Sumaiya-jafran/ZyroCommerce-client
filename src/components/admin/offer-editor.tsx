'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { browserApi } from '@/lib/api/browser';
import {
  emptyOfferForm,
  OFFER_TYPE_TEXT,
  offerBody,
  offerToForm,
  type AdminOffer,
  type OfferForm,
  type OfferType,
} from '@/lib/admin/offers';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';
import { offerLabel } from '@/lib/offers';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextAreaField, TextField } from './field';
import { OfferStateBadge } from './offer-list';

type Message = { tone: 'error' | 'success'; text: string } | null;
type ProductPick = AdminOffer['products'][number];

const HARD_LIMIT_BYTES = 10_000_000;

/** Creates an offer (no id) or edits one: details, products, banner and publishing (FR-R2-01). */
export function OfferEditor({ offerId }: { offerId?: string }) {
  const { can } = useAdmin();
  const router = useRouter();
  const allowed = can('OFFERS_MANAGE');
  const [offer, setOffer] = useState<AdminOffer | null>(null);
  const [form, setForm] = useState<OfferForm>(() => emptyOfferForm(new Date()));
  const [picked, setPicked] = useState<Map<string, ProductPick>>(new Map());
  const [message, setMessage] = useState<Message>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed || !offerId) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/offers/{id}', { params: { path: { id: offerId } } })
      .then(({ data, error, response }) => {
        if (cancelled) return;
        if (response.status === 404) setLoadError('This offer does not exist.');
        else if (!data) setLoadError(apiMessage(error));
        else load(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, offerId]);

  function load(data: AdminOffer) {
    setOffer(data);
    setForm(offerToForm(data));
    setPicked(new Map(data.products.map((p) => [p.id, p])));
  }

  if (!allowed) return <NoPermission what="manage offers" />;
  if (loadError) return <FormMessage tone="error">{loadError}</FormMessage>;
  if (offerId && !offer) return <p className="text-muted-foreground text-sm">Loading…</p>;

  const set = <K extends keyof OfferForm>(key: K, value: OfferForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };
  const archived = offer?.status === 'ARCHIVED';

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const built = offerBody(form);
    if ('error' in built) {
      setMessage({ tone: 'error', text: built.error });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = offer
        ? await browserApi.PUT('/admin/offers/{id}', {
            params: { path: { id: offer.id } },
            body: built.body,
          })
        : await browserApi.POST('/admin/offers', { body: built.body });
      if (!res.data) {
        setMessage({ tone: 'error', text: apiMessage(res.error) });
        return;
      }
      if (!offer) {
        router.replace(`/admin/offers/${res.data.id}`);
        return;
      }
      load(res.data);
      setMessage({ tone: 'success', text: 'Offer saved.' });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED', done: string) {
    if (!offer) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await browserApi.POST('/admin/offers/{id}/status', {
        params: { path: { id: offer.id } },
        body: { status },
      });
      if (res.data) {
        load(res.data);
        setMessage({ tone: 'success', text: done });
      } else setMessage({ tone: 'error', text: apiMessage(res.error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {offer ? (
        <section
          aria-label="Status"
          className="bg-background flex flex-wrap items-center gap-3 rounded-lg border p-4"
        >
          <OfferStateBadge state={offer.state} />
          <span className="text-sm font-medium">{offerLabel(offer)}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            {offer.state === 'LIVE' ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/offers/${offer.slug}`} target="_blank">
                  View in the shop
                </Link>
              </Button>
            ) : null}
            {offer.status === 'DRAFT' ? (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void changeStatus('ACTIVE', 'Offer published.')}
              >
                Publish
              </Button>
            ) : null}
            {offer.status === 'ACTIVE' ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void changeStatus('DRAFT', 'Offer taken off the shop.')}
              >
                Unpublish
              </Button>
            ) : null}
            {offer.status !== 'ARCHIVED' ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void changeStatus('ARCHIVED', 'Offer archived.')}
              >
                Archive
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void changeStatus('DRAFT', 'Offer restored as a draft.')}
              >
                Restore as draft
              </Button>
            )}
          </div>
          <p className="text-muted-foreground w-full text-xs">
            Published offers apply automatically in the cart and at checkout between their start and
            end times, and show a countdown in the shop.
          </p>
        </section>
      ) : null}

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <form
        onSubmit={(e) => void save(e)}
        className="bg-background flex flex-col gap-4 rounded-lg border p-4"
        aria-labelledby="offer-details"
      >
        <h2 id="offer-details" className="font-semibold">
          Offer details
        </h2>
        <fieldset disabled={archived || busy} className="flex flex-col gap-4">
          <TextField
            id="offer-title"
            label="Title"
            hint="Shown on the banner and the offer page, e.g. Year end sale"
            value={form.title}
            maxLength={80}
            required
            onChange={(e) => {
              set('title', e.target.value);
            }}
          />
          {offer ? (
            <TextField
              id="offer-slug"
              label="Web address"
              hint={`The offer page is /offers/${form.slug || '…'}`}
              value={form.slug}
              maxLength={100}
              onChange={(e) => {
                set('slug', e.target.value);
              }}
            />
          ) : null}
          <TextAreaField
            id="offer-description"
            label="Description (optional)"
            value={form.description}
            maxLength={500}
            className="[&_textarea]:min-h-20"
            onChange={(e) => {
              set('description', e.target.value);
            }}
          />
          <SelectField
            id="offer-type"
            label="Offer type"
            value={form.type}
            options={(Object.keys(OFFER_TYPE_TEXT) as OfferType[]).map((t) => ({
              value: t,
              label: OFFER_TYPE_TEXT[t],
            }))}
            onChange={(e) => {
              set('type', e.target.value as OfferType);
            }}
          />
          <RuleFields form={form} set={set} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="offer-starts"
              label="Starts (Bangladesh time)"
              type="datetime-local"
              value={form.startsAt}
              required
              onChange={(e) => {
                set('startsAt', e.target.value);
              }}
            />
            <TextField
              id="offer-ends"
              label="Ends (Bangladesh time)"
              hint="The countdown runs to this time; the offer stops applying then."
              type="datetime-local"
              value={form.endsAt}
              required
              onChange={(e) => {
                set('endsAt', e.target.value);
              }}
            />
          </div>
          <TextField
            id="offer-announcement"
            label="Announcement bar text (optional)"
            hint="Defaults to the title, e.g. Year end: 50% off selected kits"
            value={form.announcementText}
            maxLength={90}
            onChange={(e) => {
              set('announcementText', e.target.value);
            }}
          />
          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4"
                checked={form.showInAnnouncementBar}
                onChange={(e) => {
                  set('showInAnnouncementBar', e.target.checked);
                }}
              />
              Show in the announcement bar with a countdown
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4"
                checked={form.showOnHomepage}
                onChange={(e) => {
                  set('showOnHomepage', e.target.checked);
                }}
              />
              Show the banner on the homepage
            </label>
          </div>
          <ProductPicker
            picked={picked}
            ids={form.productIds}
            onChange={(ids, products) => {
              set('productIds', ids);
              setPicked(products);
            }}
          />
        </fieldset>
        {!archived ? (
          <Button type="submit" className="h-11 self-start" disabled={busy}>
            {offer ? 'Save changes' : 'Create draft offer'}
          </Button>
        ) : null}
      </form>

      {offer && !archived ? <BannerSection offer={offer} onChange={load} /> : null}
    </div>
  );
}

function RuleFields({
  form,
  set,
}: {
  form: OfferForm;
  set: <K extends keyof OfferForm>(key: K, value: OfferForm[K]) => void;
}) {
  if (form.type === 'PERCENT_OFF') {
    return (
      <TextField
        id="offer-percent"
        label="Percentage off"
        hint="1 to 90. Comes off every jersey in the offer."
        inputMode="numeric"
        value={form.percentOff}
        onChange={(e) => {
          set('percentOff', e.target.value);
        }}
      />
    );
  }
  if (form.type === 'BOGO') {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          id="offer-buy"
          label="Buy"
          inputMode="numeric"
          value={form.buyQty}
          onChange={(e) => {
            set('buyQty', e.target.value);
          }}
        />
        <TextField
          id="offer-get"
          label="Get"
          inputMode="numeric"
          value={form.getQty}
          onChange={(e) => {
            set('getQty', e.target.value);
          }}
        />
        <TextField
          id="offer-get-percent"
          label="% off what they get"
          hint="100 = free"
          inputMode="numeric"
          value={form.getPercentOff}
          onChange={(e) => {
            set('getPercentOff', e.target.value);
          }}
        />
        <p className="text-muted-foreground text-xs sm:col-span-3">
          The cheapest items in each group get the discount, so the shop never gives away its
          dearest jersey.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        id="offer-bundle-size"
        label="Bundle size"
        value={form.bundleSize}
        options={[
          { value: '2', label: '2 different products' },
          { value: '3', label: '3 different products' },
        ]}
        onChange={(e) => {
          set('bundleSize', e.target.value === '3' ? '3' : '2');
        }}
      />
      <TextField
        id="offer-bundle-price"
        label="Bundle price (taka)"
        hint="What the customer pays for the whole bundle"
        inputMode="decimal"
        value={form.bundlePrice}
        onChange={(e) => {
          set('bundlePrice', e.target.value);
        }}
      />
    </div>
  );
}

function ProductPicker({
  picked,
  ids,
  onChange,
}: {
  picked: Map<string, ProductPick>;
  ids: string[];
  onChange: (ids: string[], products: Map<string, ProductPick>) => void;
}) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ProductPick[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent | React.MouseEvent) {
    e.preventDefault();
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.GET('/admin/offers/products', {
        params: { query: { q: q.trim() } },
      });
      if (data) setHits(data.items);
      else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    }
  }

  const add = (p: ProductPick) => {
    if (ids.includes(p.id)) return;
    const next = new Map(picked);
    next.set(p.id, p);
    onChange([...ids, p.id], next);
  };
  const remove = (id: string) => {
    onChange(
      ids.filter((x) => x !== id),
      picked,
    );
  };

  return (
    <section aria-labelledby="offer-products-h" className="flex flex-col gap-3">
      <h3 id="offer-products-h" className="font-medium">
        Products in this offer ({ids.length})
      </h3>
      {ids.length > 0 ? (
        <ul className="divide-y rounded-md border text-sm">
          {ids.map((id) => {
            const p = picked.get(id);
            return (
              <li key={id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  {p?.name ?? id}
                  {p && p.status !== 'PUBLISHED' ? (
                    <span className="text-muted-foreground"> · {p.status.toLowerCase()}</span>
                  ) : null}
                </span>
                {p ? <span className="text-muted-foreground">{formatTaka(p.price)}</span> : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    remove(id);
                  }}
                >
                  Remove<span className="sr-only"> {p?.name}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">No products yet. Search below to add them.</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row" role="search">
        <label htmlFor="offer-product-search" className="sr-only">
          Search products
        </label>
        <Input
          id="offer-product-search"
          type="search"
          placeholder="Product name or SKU"
          value={q}
          maxLength={100}
          onChange={(e) => {
            setQ(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void search(e as unknown as React.FormEvent);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          className="h-11 md:h-10"
          onClick={(e) => void search(e)}
        >
          Search
        </Button>
      </div>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {hits ? (
        hits.length === 0 ? (
          <p className="text-muted-foreground text-sm">No products match.</p>
        ) : (
          <ul className="divide-y rounded-md border text-sm">
            {hits.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">{p.name}</span>
                <span className="text-muted-foreground">{formatTaka(p.price)}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={ids.includes(p.id)}
                  onClick={() => {
                    add(p);
                  }}
                >
                  {ids.includes(p.id) ? 'Added' : 'Add'}
                  <span className="sr-only"> {p.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}

function BannerSection({
  offer,
  onChange,
}: {
  offer: AdminOffer;
  onChange: (offer: AdminOffer) => void;
}) {
  const [altText, setAltText] = useState(offer.banner?.altText ?? '');
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) {
      setMessage({ tone: 'error', text: 'Choose an image first.' });
      return;
    }
    if (file.size > HARD_LIMIT_BYTES) {
      setMessage({ tone: 'error', text: 'The image is too large.' });
      return;
    }
    const description = (altText.trim() || offer.title).slice(0, 200);
    const body = new FormData();
    body.append('altText', description.length >= 3 ? description : `${offer.title} banner`);
    body.append('file', file);
    setBusy(true);
    setMessage(null);
    try {
      const res = await browserApi.POST('/admin/offers/{id}/banner', {
        params: { path: { id: offer.id } },
        // openapi-fetch sends FormData as is, and the browser sets the multipart boundary.
        body: body as never,
      });
      if (res.data) {
        onChange(res.data);
        setMessage({ tone: 'success', text: 'Banner saved.' });
        if (fileInput.current) fileInput.current.value = '';
      } else setMessage({ tone: 'error', text: apiMessage(res.error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function removeBanner() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await browserApi.DELETE('/admin/offers/{id}/banner', {
        params: { path: { id: offer.id } },
      });
      if (res.data) {
        onChange(res.data);
        setMessage({ tone: 'success', text: 'Banner removed.' });
      } else setMessage({ tone: 'error', text: apiMessage(res.error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="banner-heading"
      className="bg-background flex flex-col gap-4 rounded-lg border p-4"
    >
      <h2 id="banner-heading" className="font-semibold">
        Banner
      </h2>
      {offer.banner ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded file
        <img
          src={offer.banner.url}
          alt={offer.banner.altText}
          width={offer.banner.width}
          height={offer.banner.height}
          className="h-auto max-h-64 w-full rounded-md object-cover"
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          No banner yet. Without one, the shop shows the offer&apos;s label in large letters.
        </p>
      )}
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <form onSubmit={(e) => void upload(e)} className="flex flex-col gap-3">
        <TextField
          id="banner-alt"
          label="Describe the banner"
          hint="Read out by screen readers, e.g. Three jerseys on a red background"
          value={altText}
          maxLength={200}
          onChange={(e) => {
            setAltText(e.target.value);
          }}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="banner-file" className="text-sm font-medium">
            Image (JPEG, PNG, WebP or AVIF; a wide 5:2 image, such as 1600 × 640, shows in full)
          </label>
          <input
            id="banner-file"
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {offer.banner ? 'Replace banner' : 'Upload banner'}
          </Button>
          {offer.banner ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void removeBanner()}
            >
              Remove banner
            </Button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
