import { SiteHeader } from '@/components/site-header';

/** Storefront pages share the shop header; admin pages have their own layout and sign-in. */
export default function StoreLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}
