'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';

import { ORDER_STATUS_TEXT } from '@/components/orders/order-details';
import { browserApi } from '@/lib/api/browser';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';
import type { OrderView } from '@/lib/cart/types';
import { estimateDeliveryFee } from '@/lib/catalog/home';
import type { ShopInfo } from '@/lib/catalog/types';
import { formatTaka } from '@/lib/money';

import { EASE, Reveal } from './reveal';

export interface Places {
  divisions: { id: number; name: string }[];
  districts: { id: number; name: string; divisionId: number }[];
}

const HAPPY_PATH = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;
const STEP_TEXT: Record<(typeof HAPPY_PATH)[number], string> = {
  PENDING: 'Order placed',
  CONFIRMED: 'Order confirmed',
  PROCESSING: 'Packed at the shop',
  SHIPPED: 'With the courier',
  DELIVERED: 'Pay cash to the courier',
};
const when = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Dhaka',
});

export function DeliveryAndTrack({
  info,
  places,
}: {
  info: Pick<ShopInfo, 'rules' | 'freeDeliveryThreshold'>;
  places: Places | null;
}) {
  return (
    <section
      className="wrap"
      aria-label="Delivery and order tracking"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <div className="dt">
        {places ? <DeliveryCalculator info={info} places={places} /> : null}
        <TrackPanel />
      </div>
    </section>
  );
}

function DeliveryCalculator({
  info,
  places,
}: {
  info: Pick<ShopInfo, 'rules' | 'freeDeliveryThreshold'>;
  places: Places;
}) {
  const dhaka = places.districts.find((d) => d.name === 'Dhaka') ?? places.districts[0];
  const [divisionId, setDivisionId] = useState(dhaka?.divisionId ?? places.divisions[0]?.id ?? 0);
  const [districtId, setDistrictId] = useState(dhaka?.id ?? 0);
  const [value, setValue] = useState(150_000); // paisa
  const districts = useMemo(
    () => places.districts.filter((d) => d.divisionId === divisionId),
    [places.districts, divisionId],
  );
  const district = districts.find((d) => d.id === districtId) ?? districts[0];
  const fee = district ? estimateDeliveryFee(value, district.id, info) : null;
  const threshold = info.freeDeliveryThreshold;

  return (
    <Reveal className="panel">
      <span className="lab" style={{ color: '#5A5C63' }}>
        06 · Delivery charge
      </span>
      <h3 className="disp">What will delivery cost?</h3>
      <div className="f2">
        <label className="fld">
          Division
          <select
            value={divisionId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setDivisionId(id);
              setDistrictId(places.districts.find((d) => d.divisionId === id)?.id ?? 0);
            }}
          >
            {places.divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="fld">
          District
          <select
            value={district?.id ?? ''}
            onChange={(e) => {
              setDistrictId(Number(e.target.value));
            }}
          >
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <label className="fld" htmlFor="ov">
          Order value: {formatTaka(value)}
        </label>
        <input
          id="ov"
          className="range2"
          type="range"
          min={50_000}
          max={600_000}
          step={5_000}
          value={value}
          onChange={(e) => {
            setValue(Number(e.target.value));
          }}
        />
      </div>
      <div className="fee" aria-live="polite">
        <div>
          <small>Delivery to {district?.name ?? 'your district'}</small>
          <AnimatePresence mode="wait" initial={false}>
            <motion.strong
              key={String(fee)}
              initial={{ y: -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              style={{ display: 'block' }}
            >
              {fee === null ? 'Not available' : fee === 0 ? 'Free' : formatTaka(fee)}
            </motion.strong>
          </AnimatePresence>
        </div>
      </div>
      {threshold !== null ? (
        <div className="freebar">
          <span>
            {value >= threshold
              ? 'Free delivery on this order'
              : `Add ${formatTaka(threshold - value)} more for free delivery`}
          </span>
          <b aria-hidden="true">
            <motion.i
              animate={{
                width: `${String(Math.min(100, Math.round((value / threshold) * 100)))}%`,
              }}
              transition={{ duration: 0.5, ease: EASE }}
            />
          </b>
        </div>
      ) : null}
      <span className="demo-note">
        An estimate from the shop’s delivery fees. Checkout shows the exact charge.
      </span>
    </Reveal>
  );
}

function TrackPanel() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<OrderView | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const number = orderNumber.trim().toUpperCase();
    const digits = phone.replace(/\D/g, '');
    if (number.length < 4) {
      setError('Enter the order number from your confirmation.');
      return;
    }
    if (!/^(?:880)?01[3-9]\d{8}$/.test(digits)) {
      setError('Enter the 11-digit mobile number you ordered with, starting 01.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.POST('/orders/lookup', {
        body: { orderNumber: number, phone: digits },
      });
      if (data) setOrder(data);
      else {
        setOrder(null);
        setError(apiMessage(apiError));
      }
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Reveal className="panel" delay={0.08}>
      <span className="lab" style={{ color: '#5A5C63' }} id="track">
        07 · Track your order
      </span>
      <h3 className="disp">Where’s my jersey?</h3>
      <p>
        No account needed. Use the order number from your confirmation and the phone number you
        ordered with.
      </p>
      <form
        onSubmit={(e) => void submit(e)}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <div className="f2">
          <label className="fld">
            Order number
            <input
              type="text"
              value={orderNumber}
              maxLength={20}
              placeholder="e.g. ZC-2611-0001"
              autoComplete="off"
              onChange={(e) => {
                setOrderNumber(e.target.value);
                setError(null);
              }}
            />
          </label>
          <label className="fld">
            Phone number
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              maxLength={20}
              placeholder="01XXXXXXXXX"
              autoComplete="tel"
              onChange={(e) => {
                setPhone(e.target.value);
                setError(null);
              }}
            />
          </label>
        </div>
        {error ? (
          <span className="err" role="alert">
            {error}
          </span>
        ) : null}
        <button type="submit" className="btn" style={{ width: 'max-content' }} disabled={busy}>
          {busy ? 'Checking…' : 'Track order'}
        </button>
      </form>
      {order ? <Timeline order={order} /> : null}
    </Reveal>
  );
}

function Timeline({ order }: { order: OrderView }) {
  const reached = new Map(order.timeline.map((t) => [t.status, t.at]));
  const onPath = (HAPPY_PATH as readonly string[]).includes(order.status);
  const rows = onPath
    ? HAPPY_PATH.map((status, i) => {
        const current = HAPPY_PATH.indexOf(order.status as (typeof HAPPY_PATH)[number]);
        const cls =
          i < current || order.status === 'DELIVERED' ? 'done' : i === current ? 'now' : '';
        const at = reached.get(status);
        return {
          key: status,
          label: ORDER_STATUS_TEXT[status],
          desc: STEP_TEXT[status],
          cls,
          time: at ? when.format(new Date(at)) : 'Next',
        };
      })
    : order.timeline.map((t, i) => ({
        key: `${t.status}-${String(i)}`,
        label: ORDER_STATUS_TEXT[t.status],
        desc: '',
        cls: i === order.timeline.length - 1 ? 'now' : 'done',
        time: when.format(new Date(t.at)),
      }));
  return (
    <motion.ol
      className="tl"
      aria-label={`Order status for ${order.orderNumber}`}
      initial="hidden"
      animate="shown"
      variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.08 } } }}
    >
      {rows.map((r) => (
        <motion.li
          key={r.key}
          className={r.cls}
          variants={{ hidden: { opacity: 0, y: 16 }, shown: { opacity: 1, y: 0 } }}
        >
          <i aria-hidden="true">{r.cls === 'done' ? '✓' : r.cls === 'now' ? '•' : ''}</i>
          <span>
            <strong>{r.label}</strong>
            {r.desc ? <small>{r.desc}</small> : null}
          </span>
          <span className="t">{r.time}</span>
        </motion.li>
      ))}
    </motion.ol>
  );
}
