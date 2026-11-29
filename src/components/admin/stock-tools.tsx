'use client';

import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { ADJUST_REASONS, buildAdjustBody, type AdjustReason } from '@/lib/admin/forms';
import type { Movement } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';

import { SelectField, TextField } from './field';

const REASON_OPTIONS = (Object.keys(ADJUST_REASONS) as AdjustReason[]).map((value) => ({
  value,
  label: `${ADJUST_REASONS[value].direction > 0 ? 'Add' : 'Remove'}: ${ADJUST_REASONS[value].label}`,
}));

/** Adds or removes stock for one size. Every change needs a reason and a note (FR-14). */
export function StockAdjust({
  variantId,
  stockQty,
  onDone,
}: {
  variantId: string;
  stockQty: number;
  onDone: (stockQty: number) => void;
}) {
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState<AdjustReason>('RESTOCK');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = variantId.slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = buildAdjustBody(qty, reason, note, stockQty);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.POST(
        '/admin/inventory/variants/{id}/adjust',
        { params: { path: { id: variantId } }, body: result.body },
      );
      if (data) {
        setQty('');
        setNote('');
        onDone(data.stockQty);
      } else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="flex flex-col gap-3"
      aria-label="Change stock"
    >
      <p className="text-sm">
        In stock now: <strong>{stockQty}</strong>
      </p>
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <SelectField
          id={`adj-reason-${id}`}
          label="Reason"
          options={REASON_OPTIONS}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value as AdjustReason);
          }}
        />
        <TextField
          id={`adj-qty-${id}`}
          label="Units"
          inputMode="numeric"
          required
          value={qty}
          onChange={(e) => {
            setQty(e.target.value);
          }}
        />
      </div>
      <TextField
        id={`adj-note-${id}`}
        label="Note"
        hint="Who, what or why, for example the supplier invoice number."
        required
        maxLength={300}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <Button type="submit" size="sm" className="self-start" disabled={busy}>
        {busy ? 'Saving…' : 'Save stock change'}
      </Button>
    </form>
  );
}

const REASON_TEXT: Record<string, string> = {
  INITIAL_STOCK: 'Opening stock',
  RESTOCK: 'New stock',
  ADJUSTMENT_UP: 'Count correction',
  ADJUSTMENT_DOWN: 'Count correction',
  DAMAGE: 'Damaged',
  LOSS: 'Lost',
  RESERVED: 'Ordered',
  RESERVATION_RELEASED: 'Order cancelled',
  RESERVATION_EXPIRED: 'Order expired',
  RETURN_RECEIVED: 'Returned',
  RETURN_RESTOCKED: 'Return put back on sale',
  RETURN_WRITTEN_OFF: 'Return written off',
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});

/** Stock history of one size, newest first (FR-14). */
export function StockHistory({ variantId }: { variantId: string }) {
  const [items, setItems] = useState<Movement[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void browserApi
      .GET('/admin/inventory/variants/{id}/movements', {
        params: { path: { id: variantId }, query: { page } },
      })
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        if (data) {
          setItems((current) => (page === 1 ? data.items : [...(current ?? []), ...data.items]));
          setTotal(data.total);
        } else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [variantId, page]);

  if (error) return <FormMessage tone="error">{error}</FormMessage>;
  if (!items) return <p className="text-muted-foreground text-sm">Loading…</p>;
  if (items.length === 0)
    return <p className="text-muted-foreground text-sm">No stock changes yet.</p>;

  return (
    <div className="flex flex-col gap-2">
      <ol className="divide-y text-sm">
        {items.map((m) => (
          <li key={m.id} className="flex flex-wrap gap-x-3 py-2">
            <span
              className={
                m.qtyChange > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }
            >
              {m.qtyChange > 0 ? '+' : ''}
              {m.qtyChange}
            </span>
            <span className="font-medium">
              {REASON_TEXT[m.reason] ?? m.reason}
              {m.bucket === 'QUARANTINE' ? ' (awaiting inspection)' : ''}
            </span>
            <span className="text-muted-foreground">left {m.qtyAfter}</span>
            {m.orderNumber ? <span className="text-muted-foreground">{m.orderNumber}</span> : null}
            <span className="text-muted-foreground w-full text-xs">
              {dateFormat.format(new Date(m.at))} · {m.actor}
              {m.note ? ` · ${m.note}` : ''}
            </span>
          </li>
        ))}
      </ol>
      {items.length < total ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => {
            setPage((p) => p + 1);
          }}
        >
          Show older
        </Button>
      ) : null}
    </div>
  );
}
