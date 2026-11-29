import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';

import { SiteHeader } from '@/components/site-header';
import { CustomerSessionProvider } from '@/lib/auth/use-customer-session';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'ZyroCommerce',
    template: '%s | ZyroCommerce',
  },
  description:
    'Football jerseys by team, league and size, with Cash on Delivery across Bangladesh.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <CustomerSessionProvider>
          <SiteHeader />
          {children}
        </CustomerSessionProvider>
      </body>
    </html>
  );
}
