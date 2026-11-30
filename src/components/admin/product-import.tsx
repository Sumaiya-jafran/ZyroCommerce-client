'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { apiUrl, browserApi } from '@/lib/api/browser';
import type { paths } from '@/lib/api/schema';
import { apiMessage } from '@/lib/auth/messages';
import { cn } from '@/lib/utils';

import { NoPermission, useAdmin } from './admin-shell';

type Report =
  paths['/admin/catalog/products/import']['post']['responses'][200]['content']['application/json'];
type Row = Report['rows'][number];

const MAX_BYTES = 2_000_000;

const COLUMNS: [string, string][] = [
  ['product_name', 'Required. Rows with the same name (or slug) are one product.'],
  ['slug', 'Optional. Made from the name when empty; matches an existing product.'],
  ['category', 'Required. Must already exist (matched by name).'],
  ['league, team, brand', 'Optional. Must already exist.'],
  ['original_price_bdt', 'Required, in taka, e.g. 1800.'],
  ['sale_price_bdt', 'Optional, not above the original price.'],
  ['description', 'Optional. New products use the name until you write one.'],
  ['sku, size, colour', 'Required, one row per size. The SKU matches an existing size.'],
  ['variant_price_bdt', 'Optional price for that size only.'],
  ['stock', 'Opening stock for new sizes only (needs Manage stock).'],
  ['variant_active', 'Optional: true or false.'],
];

function describe(row: Row): string {
  if (row.errors.length > 0) return row.errors.join('. ');
  if (row.changes.length === 0) return 'No change';
  return row.changes.join(', ');
}

/** Product CSV import (R2-1, A-103): check the file, see every change, then apply all or none. */
export function ProductImport() {
  const { can } = useAdmin();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'check' | 'apply' | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (!can('PRODUCTS_MANAGE')) return <NoPermission what="manage products" />;

  async function send(apply: boolean) {
    if (!file) return;
    setBusy(apply ? 'apply' : 'check');
    setError(null);
    const body = new FormData();
    body.append('apply', String(apply));
    body.append('file', file);
    try {
      const res = await browserApi.POST('/admin/catalog/products/import', {
        // openapi-fetch sends FormData as is, and the browser sets the multipart boundary.
        body: body as never,
      });
      if (res.data) setReport(res.data);
      else {
        setReport(null);
        setError(apiMessage(res.error));
      }
    } catch {
      // Also when the browser cannot read the file any more (changed or moved since choosing it).
      setReport(null);
      setError('The file could not be sent. Choose it again and retry.');
    } finally {
      setBusy(null);
    }
  }

  const s = report?.summary;
  // Long files are mostly unchanged rows; list only rows with a change or a problem first.
  const shown = report
    ? report.rows.filter((r) => showAll || r.errors.length > 0 || r.changes.length > 0)
    : [];
  const hidden = report ? report.rows.length - shown.length : 0;
  const changes = s ? s.productsCreated + s.productsUpdated + s.sizesCreated + s.sizesUpdated : 0;

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-background flex flex-col gap-4 rounded-lg border p-4">
        <p className="text-sm">
          Upload a CSV with the same columns as{' '}
          <a
            href={apiUrl('/admin/catalog/products/export.csv')}
            download
            className="underline underline-offset-2"
          >
            Download CSV
          </a>
          , so the easiest start is to download, edit and upload it again. You first see what will
          change; nothing is saved until you press Import. New products are added as drafts, and the
          stock of existing sizes is never changed by an import.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            aria-label="CSV file"
            className="text-sm file:mr-3 file:rounded-md file:border file:bg-transparent file:px-3 file:py-1.5"
            onChange={(e) => {
              const chosen = e.target.files?.[0] ?? null;
              setReport(null);
              setError(null);
              if (chosen && chosen.size > MAX_BYTES) {
                setFile(null);
                setError('CSV files can be up to 2 MB. Split the file and import it in parts.');
                return;
              }
              setFile(chosen);
            }}
          />
          <Button disabled={!file || busy !== null} onClick={() => void send(false)}>
            {busy === 'check' ? 'Checking…' : 'Check file'}
          </Button>
        </div>
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Columns</summary>
          <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[12rem_1fr]">
            {COLUMNS.map(([name, text]) => (
              <div key={name} className="contents">
                <dt className="font-mono text-xs">{name}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </details>
      </section>

      {report && s ? (
        <section className="flex flex-col gap-4" aria-labelledby="import-result">
          <h2 id="import-result" className="font-semibold">
            {report.applied
              ? 'Imported'
              : s.rowsWithErrors > 0
                ? 'Fix these rows first'
                : 'Ready to import'}
          </h2>
          {report.applied ? (
            <FormMessage tone="success">
              Done: {s.productsCreated} new products, {s.productsUpdated} updated, {s.sizesCreated}{' '}
              new sizes, {s.sizesUpdated} sizes updated. New products are drafts:{' '}
              <Link href="/admin/products" className="underline">
                add photos and publish them
              </Link>
              .
            </FormMessage>
          ) : s.rowsWithErrors > 0 ? (
            <FormMessage tone="error">
              {s.rowsWithErrors} {s.rowsWithErrors === 1 ? 'row has' : 'rows have'} a problem.
              Nothing was saved. Fix the file and check it again.
            </FormMessage>
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>
                {s.productsCreated} new products, {s.productsUpdated} updated, {s.sizesCreated} new
                sizes, {s.sizesUpdated} sizes updated, {s.unchanged} rows unchanged.
              </span>
              <Button disabled={busy !== null || changes === 0} onClick={() => void send(true)}>
                {busy === 'apply' ? 'Importing…' : 'Import'}
              </Button>
            </div>
          )}
          {hidden > 0 || showAll ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={showAll}
                onChange={(e) => {
                  setShowAll(e.target.checked);
                }}
              />
              Show unchanged rows{hidden > 0 ? ` (${String(hidden)})` : ''}
            </label>
          ) : null}
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Row
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    SKU
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    What happens
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {shown.map((row) => (
                  <tr key={row.row} className={cn(row.errors.length > 0 && 'bg-red-500/5')}>
                    <td className="px-3 py-2 tabular-nums">{row.row}</td>
                    <td className="px-3 py-2 font-mono text-xs">{row.slug}</td>
                    <td className="px-3 py-2 font-mono text-xs">{row.sku}</td>
                    <td
                      className={cn(
                        'px-3 py-2',
                        row.errors.length > 0 && 'text-red-700 dark:text-red-300',
                      )}
                    >
                      {describe(row)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
