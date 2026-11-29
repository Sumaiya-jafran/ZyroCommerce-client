'use client';

import { useSyncExternalStore } from 'react';

import { describeTimeLeft, formatTimeLeft, timeLeft, type TimeLeft } from '@/lib/offers';
import { cn } from '@/lib/utils';

/** One shared one-second tick for every countdown on the page. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    for (const l of listeners) l();
  }, 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * Milliseconds since the epoch, ticking each second. Null on the server and during hydration
 * (the server snapshot is 0), so server and client HTML always match.
 */
function useNow(): number | null {
  const seconds = useSyncExternalStore(subscribe, nowSeconds, () => 0);
  return seconds === 0 ? null : seconds * 1000;
}

export function useTimeLeft(endsAt: string): TimeLeft | null {
  const now = useNow();
  return now === null ? null : timeLeft(endsAt, now);
}

/**
 * Live "ends in" countdown (FR-R2-03). Screen readers get the time in words, read once, not
 * every second. Renders nothing once the offer has ended (or `hideWhenDone`), since the API stops
 * applying it at the same moment.
 */
export function Countdown({
  endsAt,
  label = 'Ends in',
  className,
  boxed = false,
}: {
  endsAt: string;
  label?: string;
  className?: string;
  /** Days, hours, minutes and seconds in separate boxes (offer banners). */
  boxed?: boolean;
}) {
  const left = useTimeLeft(endsAt);
  if (left?.done) return <span className={className}>Offer ended</span>;
  const words = left ? describeTimeLeft(left) : '';
  if (boxed) {
    const cells: [string, number | null][] = [
      ['days', left?.days ?? null],
      ['hrs', left?.hours ?? null],
      ['min', left?.minutes ?? null],
      ['sec', left?.seconds ?? null],
    ];
    return (
      <span className={cn('cd-boxes', className)} role="timer" aria-label={`${label}: ${words}`}>
        {cells.map(([unit, value]) => (
          <span key={unit} className="cd-box" aria-hidden="true">
            <b>{value === null ? '--' : String(value).padStart(2, '0')}</b>
            <small>{unit}</small>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={className} role="timer" aria-label={`${label}: ${words}`}>
      <span aria-hidden="true">
        {label} {left ? formatTimeLeft(left) : '--:--:--'}
      </span>
    </span>
  );
}
