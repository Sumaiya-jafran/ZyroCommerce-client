'use client';

import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import {
  activeShipment,
  BOOKING_TEXT,
  buildManualTrackingBody,
  canBookCourier,
  canEnterTracking,
  dhakaDateTime,
  SIMULATE_STATUSES,
  TRACKING_TEXT,
  type AdminOrder,
  type CourierOption,
  type TrackingStatus,
} from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { SelectField, TextField } from './field';

type Message = { tone: 'error' | 'success'; text: string } | null;

/**
 * Courier booking for one order (FR-12): book with a courier, or type a tracking id when the
 * courier is down or another courier carried the parcel. The test courier can also act out
 * its status updates, so the whole flow can be tried before a real courier is set up.
 */
export function OrderShipping({
  order,
  canShip,
  onChanged,
}: {
  order: AdminOrder;
  /** Orders update plus Manage couriers. */
  canShip: boolean;
  /** Reload the order after a change. */
  onChanged: () => Promise<void>;
}) {
  const [couriers, setCouriers] = useState<CourierOption[]>([]);
  const [courier, setCourier] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [carrierName, setCarrierName] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [markShipped, setMarkShipped] = useState(true);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!canShip) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/couriers')
      .then(({ data }) => {
        if (cancelled || !data) return;
        // Pathao, Steadfast and RedX are listed before their keys are added; only connected ones book.
        const usable = data.items.filter((c) => c.connected);
        setCouriers(usable);
        setCourier((current) => current || (usable[0]?.provider ?? ''));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [canShip]);

  const active = activeShipment(order.shipments);
  const bookable = canShip && canBookCourier(order);
  const manualAllowed = canShip && canEnterTracking(order);
  if (order.shipments.length === 0 && !bookable && !manualAllowed) return null;

  async function act(call: () => Promise<{ error?: unknown; data?: unknown }>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await call();
      if (data === undefined) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return false;
      }
      await onChanged();
      setMessage({ tone: 'success', text: done });
      return true;
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function book() {
    const provider = couriers.find((c) => c.provider === courier)?.provider;
    if (!provider) return;
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/orders/{id}/shipments', {
        params: { path: { id: order.id } },
        body: { courier: provider },
      });
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      await onChanged();
      setMessage(
        data.failed
          ? {
              tone: 'error',
              text: 'The courier refused this parcel. Check the address and phone, or enter a tracking id by hand.',
            }
          : data.queued
            ? {
                tone: 'success',
                text: 'The courier could not be reached. The booking is queued and will be retried; you can keep packing.',
              }
            : { tone: 'success', text: 'Parcel booked with the courier.' },
      );
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function saveManual(event: React.FormEvent) {
    event.preventDefault();
    const built = buildManualTrackingBody(carrierName, trackingCode, markShipped);
    if ('error' in built) {
      setMessage({ tone: 'error', text: built.error });
      return;
    }
    const ok = await act(
      () =>
        browserApi.POST('/admin/orders/{id}/shipments/manual', {
          params: { path: { id: order.id } },
          body: built.body,
        }),
      built.body.markShipped ? 'Tracking id saved and order marked shipped.' : 'Tracking id saved.',
    );
    if (ok) {
      setManualOpen(false);
      setCarrierName('');
      setTrackingCode('');
    }
  }

  const canSimulate =
    canShip &&
    active?.bookingStatus === 'BOOKED' &&
    couriers.some((c) => c.provider === active.courier && c.canSimulate);

  return (
    <section
      aria-labelledby="shipping-heading"
      className="bg-background flex flex-col gap-3 rounded-lg border p-4 text-sm"
    >
      <h3 id="shipping-heading" className="font-semibold">
        Delivery
      </h3>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      {order.shipments.length > 0 ? (
        <ul className="divide-y">
          {order.shipments.map((s) => (
            <li key={s.id} className="flex flex-col gap-0.5 py-2 first:pt-0">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{s.carrier}</span>
                {s.trackingCode ? <span className="font-mono">{s.trackingCode}</span> : null}
                <span className="text-muted-foreground">{BOOKING_TEXT[s.bookingStatus]}</span>
              </span>
              {s.bookingStatus === 'BOOKED' && s.trackingStatus ? (
                <span>
                  {TRACKING_TEXT[s.trackingStatus] ?? s.trackingStatus}
                  {s.lastSyncedAt
                    ? ` · updated ${dhakaDateTime.format(new Date(s.lastSyncedAt))}`
                    : ''}
                </span>
              ) : null}
              {s.codAmount > 0 && s.bookingStatus !== 'CANCELLED' ? (
                <span className="text-muted-foreground">
                  Collect {formatTaka(s.codAmount)} cash
                </span>
              ) : null}
              {s.bookingStatus === 'FAILED' ? (
                <span className="text-destructive">
                  The courier kept refusing. Book again or enter a tracking id by hand.
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Not booked with a courier yet.</p>
      )}

      {bookable && couriers.length > 0 ? (
        <div className="flex flex-wrap items-end gap-2">
          <SelectField
            id="ship-courier"
            label="Courier"
            value={courier}
            onChange={(e) => setCourier(e.target.value)}
            options={couriers.map((c) => ({ value: c.provider, label: c.label }))}
            className="min-w-48 flex-1"
          />
          <Button disabled={busy || !courier} onClick={() => void book()}>
            Book courier
          </Button>
        </div>
      ) : null}

      {manualAllowed ? (
        manualOpen ? (
          <form onSubmit={(e) => void saveManual(e)} className="flex flex-col gap-3 border-t pt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                id="ship-carrier"
                label="Courier name"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                placeholder="e.g. Sundarban Courier"
                maxLength={60}
                required
              />
              <TextField
                id="ship-tracking"
                label="Tracking id"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                maxLength={60}
                required
              />
            </div>
            {order.status === 'CONFIRMED' || order.status === 'PROCESSING' ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={markShipped}
                  onChange={(e) => setMarkShipped(e.target.checked)}
                />
                Mark the order shipped
              </label>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                Save tracking id
              </Button>
              <Button type="button" variant="ghost" onClick={() => setManualOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div>
            <Button variant="outline" size="sm" onClick={() => setManualOpen(true)}>
              Enter tracking id by hand
            </Button>
          </div>
        )
      ) : null}

      {canSimulate && active ? (
        <div className="flex flex-col gap-2 border-t border-dashed pt-3">
          <p className="text-muted-foreground text-xs">
            Test courier: act out what the courier would report. Not available on the live shop.
          </p>
          <div className="flex flex-wrap gap-2">
            {SIMULATE_STATUSES.map((status: TrackingStatus) => (
              <Button
                key={status}
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      browserApi.POST('/admin/shipments/{id}/mock-event', {
                        params: { path: { id: active.id } },
                        body: { status },
                      }),
                    `Courier update applied: ${TRACKING_TEXT[status] ?? status}.`,
                  )
                }
              >
                {TRACKING_TEXT[status] ?? status}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
