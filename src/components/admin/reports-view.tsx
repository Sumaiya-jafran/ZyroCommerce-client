'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import {
  checkRange,
  presetRange,
  RANGE_PRESETS,
  type Kpis,
  type SalesReport,
  type StockReport,
  type TopProducts,
} from '@/lib/admin/staff';
import { apiUrl, browserApi } from '@/lib/api/browser';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';
import { TextField } from './field';

interface Data {
  kpis: Kpis;
  sales: SalesReport | null;
  top: TopProducts | null;
  stock: StockReport;
}

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function Card({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-background rounded-lg border p-4">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}

function CsvLink({ path, range }: { path: string; range: { from: string; to: string } }) {
  const query = new URLSearchParams(range).toString();
  return (
    <a href={apiUrl(`${path}?${query}`)} download className="text-sm underline underline-offset-4">
      Download CSV
    </a>
  );
}

/** KPI cards and the sales, best-seller and stock-out reports (FR-17). */
export function ReportsView() {
  const { can } = useAdmin();
  const allowed = can('REPORTS_LIMITED');
  const full = can('REPORTS_FULL');
  const [range, setRange] = useState(() => presetRange(30));
  const [draft, setDraft] = useState(range);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const query = { query: range };
    void Promise.all([
      browserApi.GET('/admin/reports/kpis', { params: query }),
      full ? browserApi.GET('/admin/reports/sales', { params: query }) : null,
      full ? browserApi.GET('/admin/reports/top-products', { params: query }) : null,
      browserApi.GET('/admin/reports/stock', { params: query }),
    ])
      .then(([kpis, sales, top, stock]) => {
        if (cancelled) return;
        if (!kpis.data || !stock.data) {
          setError(apiMessage(kpis.error ?? stock.error));
          return;
        }
        setError(null);
        setData({
          kpis: kpis.data,
          sales: sales?.data ?? null,
          top: top?.data ?? null,
          stock: stock.data,
        });
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, full, range]);

  if (!allowed) return <NoPermission what="see reports" />;

  function apply(event: React.FormEvent) {
    event.preventDefault();
    const problem = checkRange(draft.from, draft.to);
    if (problem) setError(problem);
    else setRange(draft);
  }

  const k = data?.kpis;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={apply} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Quick ranges">
          {RANGE_PRESETS.map((p) => {
            const r = presetRange(p.days);
            const active = r.from === range.from && r.to === range.to;
            return (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                aria-pressed={active}
                onClick={() => {
                  setDraft(r);
                  setRange(r);
                }}
              >
                {p.label}
              </Button>
            );
          })}
        </div>
        <TextField
          id="from"
          label="From"
          type="date"
          value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })}
          className="w-40"
        />
        <TextField
          id="to"
          label="To"
          type="date"
          value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          className="w-40"
        />
        <Button type="submit" variant="secondary">
          Show
        </Button>
      </form>

      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!k ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {full && k.sales !== null ? (
              <Card
                label="Sales"
                value={formatTaka(k.sales)}
                hint={`Average order ${formatTaka(k.averageOrderValue ?? 0)}`}
              />
            ) : null}
            <Card
              label="Orders"
              value={String(k.ordersPlaced)}
              hint={k.ordersCancelled > 0 ? `${String(k.ordersCancelled)} cancelled` : undefined}
            />
            <Card
              label="Open orders"
              value={String(k.openOrders)}
              hint={
                k.awaitingPhoneCheck > 0 ? `${String(k.awaitingPhoneCheck)} to call` : 'Right now'
              }
            />
            <Card
              label="Low or sold out"
              value={String(k.lowStockSizes + k.outOfStockSizes)}
              hint={`${String(k.outOfStockSizes)} sizes sold out`}
            />
          </div>
          <p className="text-muted-foreground -mt-3 text-xs">
            Sales count orders placed in these days that were not cancelled or returned, including
            delivery fees. Days are Bangladesh time.
          </p>

          {data.sales ? (
            <section
              aria-labelledby="sales-heading"
              className="bg-background rounded-lg border p-4"
            >
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 id="sales-heading" className="font-semibold">
                  Sales by day
                </h2>
                <CsvLink path="/admin/reports/sales.csv" range={range} />
              </div>
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="text-muted-foreground bg-background sticky top-0 text-left">
                    <tr>
                      <th className="py-1 font-normal">Day</th>
                      <th className="py-1 text-right font-normal">Orders</th>
                      <th className="py-1 text-right font-normal">Items</th>
                      <th className="py-1 text-right font-normal">Sales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y tabular-nums">
                    {[...data.sales.days].reverse().map((d) => (
                      <tr key={d.day} className={d.orders === 0 ? 'text-muted-foreground' : ''}>
                        <td className="py-1">{dayFormat.format(new Date(`${d.day}T00:00:00Z`))}</td>
                        <td className="py-1 text-right">{d.orders}</td>
                        <td className="py-1 text-right">{d.units}</td>
                        <td className="py-1 text-right">{formatTaka(d.sales)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {data.top ? (
            <section aria-labelledby="top-heading" className="bg-background rounded-lg border p-4">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 id="top-heading" className="font-semibold">
                  Best sellers
                </h2>
                <CsvLink path="/admin/reports/top-products.csv" range={range} />
              </div>
              {data.top.items.length === 0 ? (
                <p className="text-muted-foreground text-sm">No sales in these days.</p>
              ) : (
                <ol className="divide-y text-sm">
                  {data.top.items.map((p, i) => (
                    <li key={p.productSlug} className="flex gap-3 py-2">
                      <span className="text-muted-foreground w-5 tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1">{p.productName}</span>
                      <span className="text-right whitespace-nowrap tabular-nums">
                        {p.units} sold
                        <span className="text-muted-foreground block text-xs">
                          {formatTaka(p.sales)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}

          <section aria-labelledby="stock-heading" className="bg-background rounded-lg border p-4">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 id="stock-heading" className="font-semibold">
                Sold out and low stock
              </h2>
              <CsvLink path="/admin/reports/stock.csv" range={range} />
            </div>
            {data.stock.items.length === 0 ? (
              <p className="text-muted-foreground text-sm">Every size on sale has stock.</p>
            ) : (
              <ul className="divide-y text-sm">
                {data.stock.items.map((v) => (
                  <li key={v.variantId} className="flex gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      {can('PRODUCTS_MANAGE') ? (
                        <Link href={`/admin/products/${v.productId}`} className="hover:underline">
                          {v.productName}
                        </Link>
                      ) : (
                        v.productName
                      )}
                      <span className="text-muted-foreground block text-xs">
                        {v.size} · {v.colour} · <span className="font-mono">{v.sku}</span>
                      </span>
                    </span>
                    <span className="text-right whitespace-nowrap tabular-nums">
                      {v.stockQty === 0 ? (
                        <span className="font-medium text-red-700 dark:text-red-300">Sold out</span>
                      ) : (
                        `${String(v.stockQty)} left`
                      )}
                      <span className="text-muted-foreground block text-xs">
                        {v.soldInRange} sold in these days
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {full && can('ORDERS_VIEW') ? (
            <p className="text-sm">
              All orders in these days: <CsvLink path="/admin/reports/orders.csv" range={range} />
              {can('CUSTOMERS_VIEW_FULL') ? null : (
                <span className="text-muted-foreground">
                  {' '}
                  (without phone numbers and addresses)
                </span>
              )}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
