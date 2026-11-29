import { SiteHeader } from '@/components/site-header';
import { CartProvider } from '@/lib/cart/use-cart';

/** Storefront pages share the shop header and cart; admin pages have their own layout and sign-in. */
export default function StoreLayout({ children }: LayoutProps<'/'>) {
  return (
    <CartProvider>
      <SiteHeader />
      {children}
    </CartProvider>
  );
}
