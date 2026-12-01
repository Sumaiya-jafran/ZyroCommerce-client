'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { LocationFields, type LocationChoice } from '@/components/cart/address-fields';
import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { browserApi } from '@/lib/api/browser';
import {
  addLine,
  buildManualOrderBody,
  manualItem,
  setLineQty,
  setLinePrint,
  type ManualLine,
  type ManualOrderForm as Form,
  type VariantHit,
} from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import type { Locations } from '@/lib/cart/types';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextAreaField, TextField } from './field';

const EMPTY: Form = {
  channel: 'MANUAL_PHONE',
  name: '',
  phone: '',
  email: '',
  upazilaId: '',
  addressLine: '',
  deliveryInstructions: '',
};

/** A phone or walk-in order taken by staff (FR-11). The API prices it; staff read the total out. */
export function ManualOrderForm() {
  const { can } = useAdmin();
  const router = useRouter();
  const allowed = can('ORDERS_CREATE_MANUAL');
  const [locations, setLocations] = useState<Locations | null>(null);
  const [place, setPlace] = useState<LocationChoice>({
    divisionId: '',
    districtId: '',
    upazilaId: '',
  });
  const [form, setForm] = useState<Form>(EMPTY);
  const [lines, setLines] = useState<ManualLine[]>([]);
  const [search, setSearch] = useState('');
  const [hits, setHits] = useState<VariantHit[] | null>(null);
  const [quote, setQuote] = useState<{
    subtotal: number;
    discountTotal: number;
    deliveryFee: number;
    total: number;
  } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per order attempt, so a double click or a retry never makes two orders.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (!allowed) return;
    void browserApi.GET('/locations').then(({ data }) => {
      if (data) setLocations(data);
    });
  }, [allowed]);

  const upazilaId = place.upazilaId;
  // Re-quote whenever the items (or their prints) change; the server prices everything.
  const itemsKey = lines.length === 0 ? '' : JSON.stringify(lines.map(manualItem));
  useEffect(() => {
    if (upazilaId === '' || itemsKey === '') return;
    let cancelled = false;
    const items = JSON.parse(itemsKey) as ReturnType<typeof manualItem>[];
    void browserApi
      .POST('/admin/orders/manual/quote', { body: { upazilaId: Number(upazilaId), items } })
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        setQuote(data ?? null);
        setQuoteError(data ? null : apiMessage(apiError));
      });
    return () => {
      cancelled = true;
    };
  }, [upazilaId, itemsKey]);

  if (!allowed) return <NoPermission what="create orders" />;
  if (!locations) return <p className="text-muted-foreground text-sm">Loading…</p>;

  const set = (change: Partial<Form>) => {
    setForm((f) => ({ ...f, ...change }));
  };
  const shownQuote = upazilaId !== '' && lines.length > 0 ? quote : null;

  async function find(e: React.FormEvent) {
    e.preventDefault();
    if (search.trim().length < 2) return;
    const { data, error: apiError } = await browserApi.GET('/admin/orders/variant-search', {
      params: { query: { q: search.trim() } },
    });
    if (data) setHits(data.items);
    else setError(apiMessage(apiError));
  }

  async function submit() {
    const result = buildManualOrderBody(
      { ...form, upazilaId },
      lines,
      shownQuote?.total ?? null,
      idempotencyKey,
    );
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.POST('/admin/orders/manual', {
        body: result.body,
      });
      if (data) {
        router.push(`/admin/orders/${data.id}`);
        return;
      }
      setError(apiMessage(apiError));
      // A refused order (stock, blocked phone, new total) can be fixed and sent as a new attempt.
      setIdempotencyKey(crypto.randomUUID());
    } catch {
      setError(apiMessage(null)); // same key: a retry returns the order if it was created
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="items-heading"
        className="bg-background flex flex-col gap-3 rounded-lg border p-4"
      >
        <h2 id="items-heading" className="font-semibold">
          Items
        </h2>
        <form role="search" onSubmit={(e) => void find(e)} className="flex gap-2">
          <label htmlFor="variant-search" className="sr-only">
            Find a jersey
          </label>
          <Input
            id="variant-search"
            type="search"
            placeholder="Jersey name or SKU"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
          />
          <Button type="submit" variant="secondary">
            Find
          </Button>
        </form>
        {hits ? (
          hits.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nothing found.</p>
          ) : (
            <ul className="max-h-72 divide-y overflow-y-auto rounded-md border text-sm">
              {hits.map((hit) => (
                <li key={hit.variantId} className="flex items-center gap-2 p-2">
                  <span className="min-w-0 flex-1">
                    <span className="block">{hit.productName}</span>
                    <span className="text-muted-foreground text-xs">
                      {hit.size} · {hit.colour} · {formatTaka(hit.price)} ·{' '}
                      {hit.stockQty > 0 ? `${String(hit.stockQty)} in stock` : 'sold out'}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={hit.stockQty < 1}
                    aria-label={`Add ${hit.productName} ${hit.size}`}
                    onClick={() => {
                      setLines((current) => addLine(current, hit));
                    }}
                  >
                    Add
                  </Button>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {lines.length > 0 ? (
          <ul className="divide-y rounded-md border text-sm">
            {lines.map((line) => (
              <li key={line.id} className="flex flex-wrap items-center gap-2 p-2">
                <span className="min-w-0 flex-1">{line.label}</span>
                <label className="sr-only" htmlFor={`qty-${line.id}`}>
                  Quantity of {line.label}
                </label>
                <input
                  id={`qty-${line.id}`}
                  type="number"
                  min={0}
                  max={line.stockQty}
                  className="border-input bg-background h-9 w-16 rounded-md border px-2"
                  value={line.qty}
                  onChange={(e) => {
                    setLines((current) => setLineQty(current, line.id, Number(e.target.value)));
                  }}
                />
                <span className="w-20 text-right">{formatTaka(line.price * line.qty)}</span>
                {line.printing ? (
                  <span className="flex w-full flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">
                      Print (+{formatTaka(line.printing.price)} each, optional):
                    </span>
                    <label className="sr-only" htmlFor={`pn-${line.id}`}>
                      Name to print on {line.label}
                    </label>
                    <input
                      id={`pn-${line.id}`}
                      placeholder="NAME"
                      maxLength={line.printing.nameMaxLength}
                      className="border-input bg-background h-8 w-36 rounded-md border px-2 uppercase"
                      value={line.printName}
                      onChange={(e) => {
                        setLines((current) =>
                          setLinePrint(current, line.id, { printName: e.target.value }),
                        );
                      }}
                    />
                    <label className="sr-only" htmlFor={`pnum-${line.id}`}>
                      Number to print on {line.label}
                    </label>
                    <input
                      id={`pnum-${line.id}`}
                      placeholder="No."
                      inputMode="numeric"
                      maxLength={2}
                      className="border-input bg-background h-8 w-14 rounded-md border px-2"
                      value={line.printNumber}
                      onChange={(e) => {
                        setLines((current) =>
                          setLinePrint(current, line.id, {
                            printNumber: e.target.value.replace(/\D/g, ''),
                          }),
                        );
                      }}
                    />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">No items yet.</p>
        )}
      </section>

      <section
        aria-labelledby="cust-heading"
        className="bg-background flex flex-col gap-4 rounded-lg border p-4"
      >
        <h2 id="cust-heading" className="font-semibold">
          Customer and delivery
        </h2>
        <SelectField
          id="m-channel"
          label="Order taken"
          options={[
            { value: 'MANUAL_PHONE', label: 'By phone' },
            { value: 'MANUAL_WALK_IN', label: 'In the shop (walk-in)' },
          ]}
          value={form.channel}
          onChange={(e) => {
            set({ channel: e.target.value as Form['channel'] });
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="m-name"
            label="Name"
            autoComplete="off"
            maxLength={100}
            value={form.name}
            onChange={(e) => {
              set({ name: e.target.value });
            }}
          />
          <TextField
            id="m-phone"
            label="Mobile number"
            inputMode="tel"
            autoComplete="off"
            maxLength={20}
            value={form.phone}
            onChange={(e) => {
              set({ phone: e.target.value });
            }}
          />
        </div>
        <TextField
          id="m-email"
          label="Email (optional)"
          hint="If given, the customer gets the confirmation email with a tracking link."
          type="email"
          autoComplete="off"
          value={form.email}
          onChange={(e) => {
            set({ email: e.target.value });
          }}
        />
        <LocationFields locations={locations} value={place} onChange={setPlace} />
        <TextAreaField
          id="m-address"
          label="Address"
          maxLength={300}
          className="[&_textarea]:min-h-20"
          value={form.addressLine}
          onChange={(e) => {
            set({ addressLine: e.target.value });
          }}
        />
        <TextField
          id="m-instructions"
          label="Delivery instructions (optional)"
          maxLength={300}
          value={form.deliveryInstructions}
          onChange={(e) => {
            set({ deliveryInstructions: e.target.value });
          }}
        />
      </section>

      <section
        aria-live="polite"
        className="bg-background flex flex-col gap-3 rounded-lg border p-4"
      >
        {shownQuote ? (
          <dl className="grid grid-cols-[1fr_auto] gap-1 text-sm">
            <dt>Items</dt>
            <dd className="text-right">{formatTaka(shownQuote.subtotal)}</dd>
            {shownQuote.discountTotal > 0 ? (
              <>
                <dt>Offer discount</dt>
                <dd className="text-right">−{formatTaka(shownQuote.discountTotal)}</dd>
              </>
            ) : null}
            <dt>Delivery</dt>
            <dd className="text-right">{formatTaka(shownQuote.deliveryFee)}</dd>
            <dt className="text-base font-semibold">Customer pays on delivery</dt>
            <dd className="text-right text-base font-semibold">{formatTaka(shownQuote.total)}</dd>
          </dl>
        ) : (
          <p className="text-muted-foreground text-sm">
            Add items and choose the upazila to see the total.
          </p>
        )}
        {quoteError && lines.length > 0 ? (
          <FormMessage tone="error">{quoteError}</FormMessage>
        ) : null}
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <Button size="lg" disabled={busy || !shownQuote} onClick={() => void submit()}>
          {busy ? 'Placing order…' : 'Place order'}
        </Button>
      </section>
    </div>
  );
}
