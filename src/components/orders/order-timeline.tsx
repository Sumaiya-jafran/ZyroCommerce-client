import type { OrderView } from '@/lib/cart/types';

type Status = OrderView['status'];

const STEPS: { status: Status; label: string; desc: string }[] = [
  { status: 'PENDING', label: 'Pending', desc: 'Order received' },
  { status: 'CONFIRMED', label: 'Confirmed', desc: 'We call you to confirm' },
  { status: 'PROCESSING', label: 'Processing', desc: 'Packed at the shop' },
  { status: 'SHIPPED', label: 'Shipped', desc: 'Handed to the courier' },
  { status: 'DELIVERED', label: 'Delivered', desc: 'Pay cash to the courier' },
];

/** Statuses off the normal path, shown as the last step when an order ends there. */
const OFF_PATH: Partial<Record<Status, { label: string; desc: string }>> = {
  ON_HOLD: { label: 'On hold', desc: 'We couldn’t reach you; we’ll try again' },
  CANCELLED: { label: 'Cancelled', desc: 'This order will not be delivered' },
  FAILED: { label: 'Delivery failed', desc: 'The courier could not deliver it' },
  RETURNED: { label: 'Returned', desc: 'The parcel came back to the shop' },
};

/** What a shopper reads for each status (track page pill and the account pages). */
export const STATUS_PILL: Record<Status, { text: string; colour: string }> = {
  PENDING: { text: 'Pending, we’ll call to confirm', colour: '#B54708' },
  CONFIRMED: { text: 'Confirmed', colour: '#0E7A4F' },
  PROCESSING: { text: 'Processing, being packed', colour: '#0E7A4F' },
  SHIPPED: { text: 'Shipped, on the way', colour: '#B54708' },
  DELIVERED: { text: 'Delivered', colour: '#0E7A4F' },
  CANCELLED: { text: 'Cancelled', colour: '#B3261E' },
  RETURNED: { text: 'Returned', colour: '#B3261E' },
  FAILED: { text: 'Delivery failed', colour: '#B3261E' },
  ON_HOLD: { text: 'On hold', colour: '#B54708' },
};

const time = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Dhaka',
});

export interface Step {
  key: string;
  label: string;
  desc: string;
  state: 'done' | 'now' | 'next';
  at: string | null;
}

/**
 * The order's progress as the design's timeline: every step on the normal path, with the time it
 * was reached. An order that left the path (on hold, cancelled…) ends with that status.
 */
export function timelineSteps(order: Pick<OrderView, 'status' | 'timeline'>): Step[] {
  const reachedAt = new Map<Status, string>();
  for (const t of order.timeline) if (!reachedAt.has(t.status)) reachedAt.set(t.status, t.at);
  const off = OFF_PATH[order.status];
  const pathIndex = STEPS.findIndex((s) => s.status === order.status);
  // Off the path: the furthest normal step reached before it.
  const lastOnPath = off
    ? Math.max(0, ...STEPS.map((s, i) => (reachedAt.has(s.status) ? i : -1)))
    : pathIndex;
  const steps: Step[] = STEPS.map((s, i) => ({
    key: s.status,
    label: s.label,
    desc: s.desc,
    state: i < lastOnPath || (off && i === lastOnPath) ? 'done' : i === lastOnPath ? 'now' : 'next',
    at: i <= lastOnPath ? (reachedAt.get(s.status) ?? null) : null,
  }));
  if (order.status === 'DELIVERED') {
    const last = steps[steps.length - 1];
    if (last) last.state = 'done';
  }
  if (!off) return steps;
  const done = steps.slice(0, lastOnPath + 1);
  const hold = order.status === 'ON_HOLD';
  return [
    ...done,
    {
      key: order.status,
      label: off.label,
      desc: off.desc,
      state: 'now',
      at: reachedAt.get(order.status) ?? null,
    },
    ...(hold ? steps.slice(lastOnPath + 1) : []),
  ];
}

export function OrderTimeline({ order }: { order: Pick<OrderView, 'status' | 'timeline'> }) {
  return (
    <ol className="tl">
      {timelineSteps(order).map((s) => (
        <li key={s.key} className={s.state === 'next' ? '' : s.state}>
          <i aria-hidden="true">{s.state === 'done' ? '✓' : s.state === 'now' ? '•' : ''}</i>
          <span>
            <strong>{s.label}</strong>
            <small>{s.desc}</small>
            <span className="sr">
              {s.state === 'done' ? ', done' : s.state === 'now' ? ', current step' : ', to come'}
            </span>
          </span>
          <span className="t">
            {s.at ? <time dateTime={s.at}>{time.format(new Date(s.at))}</time> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
