import { Suspense } from 'react';

import {
  StoreFooterSection,
  StoreHeaderFallback,
  StoreHeaderSection,
} from '@/components/home/store-chrome';

/** Shop pages: the full header (search, track order, account, cart) and footer. */
export default function MainLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <Suspense fallback={<StoreHeaderFallback />}>
        <StoreHeaderSection />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
      <Suspense fallback={null}>
        <StoreFooterSection />
      </Suspense>
    </>
  );
}
