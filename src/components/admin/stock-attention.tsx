'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import type { StockAttention as Attention, StockRow } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';
import { StockAdjust, StockHistory } from './stock-tools';

/** Sizes at or below their low-stock level, and returned units waiting for inspection. */
export function StockAttention() {
  const { can } = useAdmin();
  const allowed = can('STOCK_MANAGE');
  const [data, setData] = useState<Attention | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/inventory/attention')
      .then(({ data: body, error: apiError }) => {
        if (cancelled) return;
        if (body) setData(body);
        else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, version]);

  if (!allowed) return <NoPermission what="manage stock" />;
  if (error) return <FormMessage tone="error">{error}</FormMessage>;
  if (!data) return <p className="text-muted-foreground text-sm">Loading…</p>;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="returns-heading" className="flex flex-col gap-3">
        <h2 id="returns-heading" className="font-semibold">
          Returns to inspect ({data.awaitingInspection.length})
        </h2>
        {data.awaitingInspection.length === 0 ? (
          <p className="text-muted-foreground text-sm">No returned units are waiting.</p>
        ) : (
          <ul className="bg-background divide-y rounded-lg border">
            {data.awaitingInspection.map((row) => (
              <li key={row.variantId} className="p-3">
                <RowTitle row={row} />
                <p className="text-sm">{row.quarantineQty} returned, waiting for inspection</p>
                <InspectReturns row={row} onDone={refresh} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="low-heading" className="flex flex-col gap-3">
        <h2 id="low-heading" className="font-semibold">
          Low stock ({data.lowStock.length})
        </h2>
        {data.lowStock.length === 0 ? (
          <p className="text-muted-foreground text-sm">Every size is above its low-stock level.</p>
        ) : (
          <ul className="bg-background divide-y rounded-lg border">
            {data.lowStock.map((row) => (
              <LowStockRow key={row.variantId} row={row} onDone={refresh} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function RowTitle({ row }: { row: StockRow }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <Link href={`/admin/products/${row.productId}`} className="font-medium hover:underline">
        {row.productName}
      </Link>
      <span className="text-sm">
        {row.size} · {row.colour}
      </span>
      <span className="text-muted-foreground font-mono text-xs">{row.sku}</span>
      {row.productStatus !== 'PUBLISHED' ? (
        <span className="text-muted-foreground text-xs">(not in the shop)</span>
      ) : null}
    </p>
  );
}

function LowStockRow({ row, onDone }: { row: StockRow; onDone: () => void }) {
  const [open, setOpen] = useState<'stock' | 'history' | null>(null);
  return (
    <li className="p-3">
      <RowTitle row={row} />
      <p className="text-sm">
        {row.stockQty === 0 ? (
          <strong className="text-red-700 dark:text-red-400">Sold out</strong>
        ) : (
          <>
            <strong>{row.stockQty}</strong> left
          </>
        )}{' '}
        <span className="text-muted-foreground">(low at {row.threshold})</span>
      </p>
      <div className="mt-2 flex gap-1">
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open === 'stock'}
          onClick={() => {
            setOpen((o) => (o === 'stock' ? null : 'stock'));
          }}
        >
          Change stock
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open === 'history'}
          onClick={() => {
            setOpen((o) => (o === 'history' ? null : 'history'));
          }}
        >
          History
        </Button>
      </div>
      {open ? (
        <div className="mt-2 rounded-md border p-3">
          {open === 'stock' ? (
            <StockAdjust variantId={row.variantId} stockQty={row.stockQty} onDone={onDone} />
          ) : (
            <StockHistory variantId={row.variantId} />
          )}
        </div>
      ) : null}
    </li>
  );
}

function InspectReturns({ row, onDone }: { row: StockRow; onDone: () => void }) {
  const [qty, setQty] = useState(String(row.quarantineQty));
  const [outcome, setOutcome] = useState<'RESTOCK' | 'WRITE_OFF'>('RESTOCK');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = row.variantId.slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(qty);
    if (!/^\d+$/.test(qty.trim()) || n < 1 || n > row.quarantineQty) {
      setError(`Enter a number from 1 to ${String(row.quarantineQty)}.`);
      return;
    }
    if (outcome === 'WRITE_OFF' && note.trim().length < 3) {
      setError('Say why the units are written off.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.POST(
        '/admin/inventory/variants/{id}/inspect-returns',
        { params: { path: { id: row.variantId } }, body: { qty: n, outcome, note: note.trim() } },
      );
      if (data) onDone();
      else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="mt-2 grid gap-3 sm:grid-cols-[12rem_6rem_1fr_auto] sm:items-end"
    >
      <SelectField
        id={`insp-outcome-${key}`}
        label="After inspection"
        options={[
          { value: 'RESTOCK', label: 'Put back on sale' },
          { value: 'WRITE_OFF', label: 'Write off' },
        ]}
        value={outcome}
        onChange={(e) => {
          setOutcome(e.target.value as 'RESTOCK' | 'WRITE_OFF');
        }}
      />
      <TextField
        id={`insp-qty-${key}`}
        label="Units"
        inputMode="numeric"
        value={qty}
        onChange={(e) => {
          setQty(e.target.value);
        }}
      />
      <TextField
        id={`insp-note-${key}`}
        label="Note"
        maxLength={300}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      <Button type="submit" size="sm" disabled={busy}>
        Save
      </Button>
      {error ? (
        <div className="sm:col-span-4">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      ) : null}
    </form>
  );
}
