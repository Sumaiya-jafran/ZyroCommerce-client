'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import {
  buildProductBody,
  EMPTY_PRODUCT_FORM,
  productToForm,
  type ProductForm,
} from '@/lib/admin/forms';
import type { AdminProduct, CatalogReference, ProductStatus } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextAreaField, TextField } from './field';
import { StatusBadge } from './product-list';
import { ProductPhotos } from './product-photos';
import { ProductVariants } from './product-variants';
import { ReferenceAdder } from './reference-adder';

type Message = { tone: 'error' | 'success'; text: string } | null;

/** Creates a product (no id) or edits one: details, status, sizes and photos. */
export function ProductEditor({ productId }: { productId?: string }) {
  const { can } = useAdmin();
  const router = useRouter();
  const [reference, setReference] = useState<CatalogReference | null>(null);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_PRODUCT_FORM);
  const [message, setMessage] = useState<Message>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allowed = can('PRODUCTS_MANAGE');

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void Promise.all([
      browserApi.GET('/admin/catalog/reference'),
      productId
        ? browserApi.GET('/admin/catalog/products/{id}', { params: { path: { id: productId } } })
        : Promise.resolve(null),
    ])
      .then(([ref, prod]) => {
        if (cancelled) return;
        if (!ref.data) {
          setLoadError(apiMessage(ref.error));
          return;
        }
        setReference(ref.data);
        if (prod) {
          if (prod.response.status === 404) {
            setLoadError('This product does not exist.');
            return;
          }
          if (!prod.data) {
            setLoadError(apiMessage(prod.error));
            return;
          }
          setProduct(prod.data);
          setForm(productToForm(prod.data));
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, productId]);

  if (!allowed) return <NoPermission what="manage products" />;
  if (loadError) return <FormMessage tone="error">{loadError}</FormMessage>;
  if (!reference || (productId && !product)) {
    return <p className="text-muted-foreground text-sm">Loading…</p>;
  }

  const set = (change: Partial<ProductForm>) => {
    setForm((f) => ({ ...f, ...change }));
  };
  const options = (list: readonly { id: string; name: string }[]) =>
    list.map((r) => ({ value: r.id, label: r.name }));
  const teams = reference.teams.filter(
    (t) => !form.leagueId || t.leagueId === form.leagueId || !t.leagueId,
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const result = buildProductBody(form);
    if ('error' in result) {
      setMessage({ tone: 'error', text: result.error });
      return;
    }
    setBusy(true);
    try {
      if (!product) {
        const { data, error } = await browserApi.POST('/admin/catalog/products', {
          body: result.body,
        });
        if (data) {
          router.replace(`/admin/products/${data.id}`);
          return;
        }
        setMessage({ tone: 'error', text: apiMessage(error) });
      } else {
        const { data, error } = await browserApi.PATCH('/admin/catalog/products/{id}', {
          params: { path: { id: product.id } },
          body: result.body,
        });
        if (data) {
          setProduct(data);
          setForm(productToForm(data));
          setMessage({ tone: 'success', text: 'Saved.' });
        } else setMessage({ tone: 'error', text: apiMessage(error) });
      }
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: ProductStatus) {
    if (!product) return;
    setMessage(null);
    setBusy(true);
    try {
      const { data, error } = await browserApi.POST('/admin/catalog/products/{id}/status', {
        params: { path: { id: product.id } },
        body: { status },
      });
      if (data) {
        setProduct(data);
        setMessage({
          tone: 'success',
          text:
            status === 'PUBLISHED'
              ? 'Published. It is now in the shop.'
              : status === 'ARCHIVED'
                ? 'Archived. It is hidden from the shop.'
                : 'Moved to drafts. It is hidden from the shop.',
        });
      } else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    if (!product) return;
    setBusy(true);
    try {
      const { data, error } = await browserApi.POST('/admin/catalog/products/{id}/duplicate', {
        params: { path: { id: product.id } },
      });
      if (data) {
        router.push(`/admin/products/${data.id}`);
        return;
      }
      setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {product ? (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={product.status} />
          {product.status === 'PUBLISHED' ? (
            <Link
              href={`/products/${product.slug}`}
              className="text-sm underline underline-offset-4"
              target="_blank"
            >
              View in shop
            </Link>
          ) : null}
          <span className="flex-1" />
          {product.status !== 'PUBLISHED' ? (
            <Button size="sm" disabled={busy} onClick={() => void changeStatus('PUBLISHED')}>
              Publish
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void changeStatus('DRAFT')}
            >
              Unpublish
            </Button>
          )}
          {product.status !== 'ARCHIVED' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void changeStatus('ARCHIVED')}
            >
              Archive
            </Button>
          ) : null}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void duplicate()}>
            Duplicate
          </Button>
        </div>
      ) : null}

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <form
        onSubmit={(e) => void save(e)}
        className="bg-background flex flex-col gap-4 rounded-lg border p-4"
      >
        <h2 className="font-semibold">Details</h2>
        <TextField
          id="p-name"
          label="Name"
          required
          maxLength={150}
          value={form.name}
          onChange={(e) => {
            set({ name: e.target.value });
          }}
        />
        <TextField
          id="p-slug"
          label="Web address"
          hint={
            product
              ? `Shop link: /products/${form.slug || '…'}. Changing it breaks old links.`
              : 'Leave blank to make one from the name.'
          }
          maxLength={100}
          value={form.slug}
          onChange={(e) => {
            set({ slug: e.target.value });
          }}
        />
        <TextAreaField
          id="p-description"
          label="Description"
          required
          maxLength={5000}
          value={form.description}
          onChange={(e) => {
            set({ description: e.target.value });
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="p-price"
            label="Regular price (৳)"
            inputMode="decimal"
            required
            value={form.originalPrice}
            onChange={(e) => {
              set({ originalPrice: e.target.value });
            }}
          />
          <TextField
            id="p-sale"
            label="Sale price (৳)"
            hint="Optional. Shown with the regular price crossed out."
            inputMode="decimal"
            value={form.salePrice}
            onChange={(e) => {
              set({ salePrice: e.target.value });
            }}
          />
        </div>
        <fieldset className="flex flex-col gap-3 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">Name and number printing</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.printEnabled}
              onChange={(e) => {
                set({ printEnabled: e.target.checked });
              }}
            />
            Customers can add a name and number to this jersey
          </label>
          {form.printEnabled ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                id="p-print-price"
                label="Printing price (৳ per item)"
                hint="Same price for a name, a number or both."
                inputMode="decimal"
                value={form.printPrice}
                onChange={(e) => {
                  set({ printPrice: e.target.value });
                }}
              />
              <TextField
                id="p-print-name"
                label="Longest name"
                hint="Characters, counting spaces (1 to 20)."
                inputMode="numeric"
                value={form.printNameMax}
                onChange={(e) => {
                  set({ printNameMax: e.target.value });
                }}
              />
              <TextField
                id="p-print-number"
                label="Highest number"
                hint="Numbers from 0 up to this (at most 99)."
                inputMode="numeric"
                value={form.printNumberMax}
                onChange={(e) => {
                  set({ printNumberMax: e.target.value });
                }}
              />
            </div>
          ) : null}
          <p className="text-muted-foreground text-xs">
            Printed jerseys can only be returned when they are faulty.
          </p>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="p-category"
            label="Category"
            required
            empty="Choose…"
            options={options(reference.categories)}
            value={form.categoryId}
            onChange={(e) => {
              set({ categoryId: e.target.value });
            }}
          />
          <SelectField
            id="p-brand"
            label="Brand"
            empty="None"
            options={options(reference.brands)}
            value={form.brandId}
            onChange={(e) => {
              set({ brandId: e.target.value });
            }}
          />
          <SelectField
            id="p-league"
            label="League"
            empty="None"
            options={options(reference.leagues)}
            value={form.leagueId}
            onChange={(e) => {
              set({ leagueId: e.target.value });
            }}
          />
          <SelectField
            id="p-team"
            label="Team"
            empty="None"
            options={options(teams)}
            value={form.teamId}
            onChange={(e) => {
              set({ teamId: e.target.value });
            }}
          />
          <SelectField
            id="p-chart"
            label="Size chart"
            empty="None"
            options={options(reference.sizeCharts)}
            value={form.sizeChartId}
            onChange={(e) => {
              set({ sizeChartId: e.target.value });
            }}
          />
        </div>
        <ReferenceAdder leagueId={form.leagueId} onAdded={setReference} />
        <details className="rounded-md border p-3">
          <summary className="cursor-pointer text-sm font-medium">Search engine text</summary>
          <div className="mt-3 flex flex-col gap-4">
            <TextField
              id="p-seo-title"
              label="Search title"
              hint={`${String(form.seoTitle.length)} of 70 characters. Blank uses the name.`}
              maxLength={70}
              value={form.seoTitle}
              onChange={(e) => {
                set({ seoTitle: e.target.value });
              }}
            />
            <TextAreaField
              id="p-seo-description"
              label="Search description"
              hint={`${String(form.seoDescription.length)} of 160 characters.`}
              maxLength={160}
              className="[&_textarea]:min-h-20"
              value={form.seoDescription}
              onChange={(e) => {
                set({ seoDescription: e.target.value });
              }}
            />
          </div>
        </details>
        <Button type="submit" className="self-start" disabled={busy}>
          {busy ? 'Saving…' : product ? 'Save details' : 'Create draft'}
        </Button>
        {!product ? (
          <p className="text-muted-foreground text-sm">
            After creating the draft you can add sizes and photos, then publish.
          </p>
        ) : null}
      </form>

      {product ? (
        <>
          <ProductVariants product={product} onChange={setProduct} />
          <ProductPhotos product={product} onChange={setProduct} />
        </>
      ) : null}
    </div>
  );
}
