import Link from 'next/link';

import { logoMark } from '@/lib/brand';

/** Round mark plus the shop name; `light` is for dark backgrounds (log in and sign up art). */
export function ShopLogo({ name, light = false }: { name: string; light?: boolean }) {
  return (
    <Link
      href="/"
      className="logo"
      aria-label={`${name}, home`}
      style={light ? { color: '#fff' } : undefined}
    >
      <i aria-hidden="true" style={light ? { background: '#E6F46A', color: '#101114' } : undefined}>
        {logoMark(name)}
      </i>
      <span className="disp" style={light ? { color: '#fff' } : undefined}>
        {name}
      </span>
    </Link>
  );
}
