'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { GENERIC_ERROR } from '@/lib/auth/messages';

interface Row {
  key: number;
  /** '' = the default rule. */
  districtId: string;
  minOrder: string;
  fee: string;
}

interface District {
  id: number;
  name: string;
}

const TAKA = /^\d{1,6}$/;
let nextKey = 1;

function toTaka(paisa: number): string {
  return String(paisa / 100);
}

/** Validates the form and converts taka to paisa. Returns an error message or the request body. */
export function buildDeliveryBody(
  rows: readonly Omit<Row, 'key'>[],
  threshold: string,
):
  | { error: string }
  | {
      body: {
        rules: { districtId: number | null; minOrderValue: number; fee: number }[];
        freeDeliveryThreshold: number | null;
      };
    } {
  const seen = new Set<string>();
  const rules = [];
  for (const row of rows) {
    const minOrder = row.minOrder.trim() === '' ? '0' : row.minOrder.trim();
    if (!TAKA.test(row.fee.trim()) || !TAKA.test(minOrder)) {
      return { error: 'Fees and minimum order values must be whole taka amounts.' };
    }
    const key = `${row.districtId}:${minOrder}`;
    if (seen.has(key))
      return { error: 'Each district can have only one fee per minimum order value.' };
    seen.add(key);
    rules.push({
      districtId: row.districtId === '' ? null : Number(row.districtId),
      minOrderValue: Number(minOrder) * 100,
      fee: Number(row.fee.trim()) * 100,
    });
  }
  if (!rules.some((r) => r.districtId === null && r.minOrderValue === 0)) {
    return { error: 'Add a default fee (all other districts, minimum order 0).' };
  }
  const t = threshold.trim();
  if (t !== '' && !TAKA.test(t))
    return { error: 'The free-delivery amount must be a whole taka amount.' };
  return { body: { rules, freeDeliveryThreshold: t === '' ? null : Number(t) * 100 } };
}

export function DeliverySettingsForm() {
  const router = useRouter();
  const [districts, setDistricts] = useState<District[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [threshold, setThreshold] = useState('');
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      browserApi.GET('/admin/settings/delivery'),
      browserApi.GET('/locations'),
    ]).then(([settings, locations]) => {
      if (cancelled) return;
      if (settings.response.status === 401) {
        router.replace('/admin/login');
        return;
      }
      if (settings.response.status === 403) {
        setForbidden(true);
        return;
      }
      if (!settings.data || !locations.data) {
        setMessage({ tone: 'error', text: GENERIC_ERROR });
        return;
      }
      setDistricts(locations.data.districts.map((d) => ({ id: d.id, name: d.name })));
      setRows(
        settings.data.rules.map((r) => ({
          key: nextKey++,
          districtId: r.districtId === null ? '' : String(r.districtId),
          minOrder: toTaka(r.minOrderValue),
          fee: toTaka(r.fee),
        })),
      );
      setThreshold(
        settings.data.freeDeliveryThreshold === null
          ? ''
          : toTaka(settings.data.freeDeliveryThreshold),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const update = (key: number, change: Partial<Row>) => {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...change } : r)));
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const result = buildDeliveryBody(rows, threshold);
    if ('error' in result) {
      setMessage({ tone: 'error', text: result.error });
      return;
    }
    setSaving(true);
    const { data, error } = await browserApi.PUT('/admin/settings/delivery', { body: result.body });
    setSaving(false);
    if (data) setMessage({ tone: 'success', text: 'Delivery fees saved.' });
    else
      setMessage({
        tone: 'error',
        text: (error as { message?: string } | undefined)?.message ?? GENERIC_ERROR,
      });
  }

  if (forbidden)
    return <FormMessage tone="error">You do not have permission to manage settings.</FormMessage>;
  if (!districts) {
    return message ? (
      <FormMessage tone={message.tone}>{message.text}</FormMessage>
    ) : (
      <p className="text-muted-foreground text-sm">Loading…</p>
    );
  }

  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Fees</legend>
        {rows.map((row, index) => (
          <div
            key={row.key}
            className="grid grid-cols-2 items-end gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_8rem_8rem_auto]"
          >
            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
              <Label htmlFor={`district-${String(row.key)}`}>District</Label>
              <select
                id={`district-${String(row.key)}`}
                className="border-input h-10 rounded-md border bg-transparent px-2 text-sm"
                value={row.districtId}
                onChange={(e) => {
                  update(row.key, { districtId: e.target.value });
                }}
              >
                <option value="">All other districts (default)</option>
                {districts.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`min-${String(row.key)}`}>Min order (৳)</Label>
              <Input
                id={`min-${String(row.key)}`}
                inputMode="numeric"
                value={row.minOrder}
                onChange={(e) => {
                  update(row.key, { minOrder: e.target.value });
                }}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`fee-${String(row.key)}`}>Fee (৳)</Label>
              <Input
                id={`fee-${String(row.key)}`}
                inputMode="numeric"
                required
                value={row.fee}
                onChange={(e) => {
                  update(row.key, { fee: e.target.value });
                }}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              className="col-span-2 sm:col-span-1"
              aria-label={`Remove fee ${String(index + 1)}`}
              onClick={() => {
                setRows((current) => current.filter((r) => r.key !== row.key));
              }}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => {
            setRows((current) => [
              ...current,
              { key: nextKey++, districtId: '', minOrder: '0', fee: '' },
            ]);
          }}
        >
          Add fee
        </Button>
      </fieldset>

      <div className="flex flex-col gap-1">
        <Label htmlFor="free-threshold">Free delivery from (৳)</Label>
        <Input
          id="free-threshold"
          inputMode="numeric"
          placeholder="Leave empty for never"
          className="max-w-48"
          value={threshold}
          onChange={(e) => {
            setThreshold(e.target.value);
          }}
        />
      </div>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <Button type="submit" disabled={saving} className="self-start">
        {saving ? 'Saving…' : 'Save delivery fees'}
      </Button>
    </form>
  );
}
