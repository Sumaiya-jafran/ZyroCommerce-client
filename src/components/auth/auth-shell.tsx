import { connection } from 'next/server';
import { Suspense } from 'react';

import { ShopLogo } from '@/components/store/logo';
import { DEFAULT_SHOP_NAME } from '@/lib/brand';
import { getShopInfo } from '@/lib/catalog/data';

import { AuthArt } from './auth-art';

const BENEFITS = [
  'Order history with live status',
  'Saved addresses for faster checkout',
  'Log in with Google or a password',
];

/**
 * Two-column frame for log in and sign up (design J-Login / J-Signup): brand art on the left,
 * the form on the right. On phones the art shrinks to a short banner above the form.
 */
export function AuthShell({ artTitle, children }: { artTitle: string; children: React.ReactNode }) {
  return (
    <main className="auth" aria-labelledby="auth-h">
      <aside className="auth-art">
        <div style={{ position: 'relative', zIndex: 3 }}>
          <Suspense fallback={<ShopLogo name={DEFAULT_SHOP_NAME} light />}>
            <AuthLogo />
          </Suspense>
        </div>
        <div className="big12" aria-hidden="true">
          12
        </div>
        <AuthArt />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            position: 'relative',
            zIndex: 3,
          }}
        >
          <h2 className="disp">{artTitle}</h2>
          <ul>
            {BENEFITS.map((text) => (
              <li key={text}>
                <i aria-hidden="true">✓</i>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <section className="auth-form">{children}</section>
    </main>
  );
}

async function AuthLogo() {
  await connection();
  const info = await getShopInfo().catch(() => null);
  return <ShopLogo name={info?.shopName ?? DEFAULT_SHOP_NAME} light />;
}
