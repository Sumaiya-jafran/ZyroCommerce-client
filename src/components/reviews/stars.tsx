import { cn } from '@/lib/utils';

const STAR =
  'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8L12 2.8z';

/** Five stars filled to `value` (0 to 5, halves and tenths allowed), labelled for screen readers. */
export function Stars({
  value,
  size = 16,
  label,
  className,
}: {
  value: number;
  size?: number;
  /** Defaults to "4.5 out of 5 stars". */
  label?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(5, value));
  return (
    <span
      className={cn('stars', className)}
      role="img"
      aria-label={label ?? `${String(clamped)} out of 5 stars`}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, clamped - i));
        return (
          <span key={i} className="star" style={{ width: size, height: size }} aria-hidden="true">
            <svg width={size} height={size} viewBox="0 0 24 24">
              <path d={STAR} />
            </svg>
            {fill > 0 ? (
              <span className="star-on" style={{ width: `${String(fill * 100)}%` }}>
                <svg width={size} height={size} viewBox="0 0 24 24">
                  <path d={STAR} />
                </svg>
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Dhaka',
});

export function reviewDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}
