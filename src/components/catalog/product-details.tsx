'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import { cn } from '@/lib/utils';

/** Product page accordion (design J-Product): one section open at a time, all closed at first. */
export function ProductDetails({
  items,
}: {
  items: { title: string; body: string; link?: { href: string; label: string } }[];
}) {
  const [open, setOpen] = useState<number>(-1);
  const id = useId();
  return (
    <div className="acc">
      {items.map((item, i) => {
        const on = open === i;
        return (
          <div key={item.title} className={cn('acc-i', on && 'is-on')}>
            <button
              type="button"
              aria-expanded={on}
              aria-controls={`${id}-${String(i)}`}
              onClick={() => {
                setOpen(on ? -1 : i);
              }}
            >
              {item.title}
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            {on ? (
              <div className="acc-b" id={`${id}-${String(i)}`}>
                <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{item.body}</p>
                {item.link ? (
                  <p style={{ margin: '8px 0 0' }}>
                    <Link href={item.link.href} style={{ fontWeight: 800, color: '#101114' }}>
                      {item.link.label}
                    </Link>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
