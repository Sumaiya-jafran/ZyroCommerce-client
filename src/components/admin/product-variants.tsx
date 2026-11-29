'use client';

import { useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import {
  buildVariantBody,
  EMPTY_VARIANT_FORM,
  suggestSku,
  variantToForm,
  type VariantForm,
} from '@/lib/admin/forms';
import type { AdminProduct, AdminVariant } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { useAdmin } from './admin-shell';
import { TextField } from './field';
import { StockAdjust, StockHistory } from './stock-tools';

type Panel = { variantId: string; kind: 'edit' | 'stock' | 'history' } | null;

/** Sizes of a product: add, edit, turn off, change stock and see stock history. */
export function ProductVariants({
  product,
  onChange,
}: {
  product: AdminProduct;
  onChange: (product: AdminProduct) => void;
}) {
  const { can } = useAdmin();
  const canStock = can('STOCK_MANAGE');
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (variantId: string, kind: NonNullable<Panel>['kind']) => {
    setPanel((p) => (p?.variantId === variantId && p.kind === kind ? null : { variantId, kind }));
  };

  async function reload() {
    const { data } = await browserApi.GET('/admin/catalog/products/{id}', {
      params: { path: { id: product.id } },
    });
    if (data) onChange(data);
  }

  async function setActive(v: AdminVariant, isActive: boolean) {
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.PATCH('/admin/catalog/variants/{id}', {
        params: { path: { id: v.id } },
        body: { isActive },
      });
      if (data) onChange(data);
      else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="sizes-heading"
      className="bg-background flex flex-col gap-4 rounded-lg border p-4"
    >
      <h2 id="sizes-heading" className="font-semibold">
        Sizes and stock
      </h2>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {product.variants.length === 0 ? (
        <p className="text-muted-foreground text-sm">Add at least one size before publishing.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {product.variants.map((v) => (
            <li key={v.id} className={v.isActive ? 'p-3' : 'bg-muted/40 p-3'}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">
                  {v.size} · {v.colour}
                </span>
                <span className="text-muted-foreground font-mono text-xs">{v.sku}</span>
                <span className="text-sm">
                  {v.price === null
                    ? formatTaka(product.salePrice ?? product.originalPrice)
                    : formatTaka(v.price)}
                  {v.price === null ? (
                    <span className="text-muted-foreground"> (product price)</span>
                  ) : null}
                </span>
                <span className="text-sm">
                  {v.stockQty} in stock
                  {v.quarantineQty > 0 ? `, ${String(v.quarantineQty)} returned` : ''}
                </span>
                {v.isLowStock && v.isActive ? (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-900 dark:text-amber-200">
                    Low stock
                  </span>
                ) : null}
                {!v.isActive ? (
                  <span className="bg-muted rounded px-2 py-0.5 text-xs font-medium">Off</span>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-expanded={panel?.variantId === v.id && panel.kind === 'edit'}
                  onClick={() => {
                    toggle(v.id, 'edit');
                  }}
                >
                  Edit
                </Button>
                {canStock ? (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={panel?.variantId === v.id && panel.kind === 'stock'}
                      onClick={() => {
                        toggle(v.id, 'stock');
                      }}
                    >
                      Change stock
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-expanded={panel?.variantId === v.id && panel.kind === 'history'}
                      onClick={() => {
                        toggle(v.id, 'history');
                      }}
                    >
                      History
                    </Button>
                  </>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void setActive(v, !v.isActive)}
                >
                  {v.isActive ? 'Turn off' : 'Turn on'}
                </Button>
              </div>
              {panel?.variantId === v.id ? (
                <div className="mt-3 rounded-md border p-3">
                  {panel.kind === 'edit' ? (
                    <VariantFormPanel
                      product={product}
                      variant={v}
                      onSaved={(p) => {
                        onChange(p);
                        setPanel(null);
                      }}
                    />
                  ) : panel.kind === 'stock' ? (
                    <StockAdjust
                      variantId={v.id}
                      stockQty={v.stockQty}
                      onDone={() => {
                        setPanel({ variantId: v.id, kind: 'history' });
                        void reload();
                      }}
                    />
                  ) : (
                    <StockHistory variantId={v.id} />
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">Add a size</summary>
        <div className="mt-3">
          <VariantFormPanel product={product} onSaved={onChange} withStock={canStock} />
        </div>
      </details>
    </section>
  );
}

function VariantFormPanel({
  product,
  variant,
  withStock = false,
  onSaved,
}: {
  product: AdminProduct;
  variant?: AdminVariant;
  withStock?: boolean;
  onSaved: (product: AdminProduct) => void;
}) {
  const [form, setForm] = useState<VariantForm>(
    variant ? variantToForm(variant) : EMPTY_VARIANT_FORM,
  );
  const [skuTouched, setSkuTouched] = useState(Boolean(variant));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const key = variant?.id.slice(0, 8) ?? 'new';

  const set = (change: Partial<VariantForm>) => {
    setForm((f) => {
      const next = { ...f, ...change };
      if (!skuTouched && ('size' in change || 'colour' in change)) {
        next.sku = suggestSku(product.slug, next.size, next.colour);
      }
      return next;
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const result = buildVariantBody(form, withStock && !variant);
    if ('error' in result) {
      setMessage({ tone: 'error', text: result.error });
      return;
    }
    setBusy(true);
    try {
      const { data, error } = variant
        ? await browserApi.PATCH('/admin/catalog/variants/{id}', {
            params: { path: { id: variant.id } },
            body: result.body,
          })
        : await browserApi.POST('/admin/catalog/products/{id}/variants', {
            params: { path: { id: product.id } },
            body: result.body,
          });
      if (data) {
        if (!variant) {
          setForm(EMPTY_VARIANT_FORM);
          setSkuTouched(false);
          setMessage({ tone: 'success', text: `Added size ${result.body.size}.` });
        }
        onSaved(data);
      } else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <TextField
          id={`v-size-${key}`}
          label="Size"
          required
          maxLength={10}
          placeholder="M"
          value={form.size}
          onChange={(e) => {
            set({ size: e.target.value });
          }}
        />
        <TextField
          id={`v-colour-${key}`}
          label="Colour"
          required
          maxLength={40}
          placeholder="Home blue"
          value={form.colour}
          onChange={(e) => {
            set({ colour: e.target.value });
          }}
        />
        <TextField
          id={`v-sku-${key}`}
          label="SKU"
          required
          maxLength={64}
          className="col-span-2 sm:col-span-1"
          value={form.sku}
          onChange={(e) => {
            setSkuTouched(true);
            set({ sku: e.target.value.toUpperCase() });
          }}
        />
        <TextField
          id={`v-price-${key}`}
          label="Price for this size (৳)"
          hint="Blank uses the product price."
          inputMode="decimal"
          value={form.price}
          onChange={(e) => {
            set({ price: e.target.value });
          }}
        />
        <TextField
          id={`v-low-${key}`}
          label="Low-stock level"
          hint="Blank uses 3."
          inputMode="numeric"
          value={form.lowStockThreshold}
          onChange={(e) => {
            set({ lowStockThreshold: e.target.value });
          }}
        />
        {withStock && !variant ? (
          <TextField
            id={`v-stock-${key}`}
            label="Opening stock"
            inputMode="numeric"
            value={form.initialStock}
            onChange={(e) => {
              set({ initialStock: e.target.value });
            }}
          />
        ) : null}
      </div>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <Button type="submit" size="sm" className="self-start" disabled={busy}>
        {busy ? 'Saving…' : variant ? 'Save size' : 'Add size'}
      </Button>
    </form>
  );
}
