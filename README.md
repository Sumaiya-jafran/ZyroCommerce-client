# ZyroCommerce Client

The storefront and admin panel for ZyroCommerce, a jersey shop. Built with Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui and Framer Motion. All data and every rule live in the API: [ZyroCommerce-server](https://github.com/Sumaiya-jafran/ZyroCommerce-server).

Requirements are in [`docs/PRD.md`](docs/PRD.md), the source of truth. Assumptions, open questions and deviations are in [`docs/decisions.md`](docs/decisions.md).

> Status: Milestone 9 (hardening). All MVP milestones are built. Storefront, cart and COD checkout are built; the admin panel has orders (phone checks, bulk changes, invoices, manual orders, cash and refunds, courier booking and tracking ids), customers, products, photos, stock, reports with CSV, staff and permissions, settings, delivery fees and the audit log. Steadfast courier booking and Sentry error tracking are ready and switch on with their credentials. Open launch questions are in `docs/decisions.md`.

## Run locally

The one-command stack (database, API and this app) runs from the server repo: see its README. Check out both repositories side by side, then run `docker compose up --build` in `ZyroCommerce-server`.

To work on this app alone with the API already running on port 4000:

```bash
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3000
```

## Scripts

| Script                            | What it does                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`                     | Development server                                                                      |
| `npm run build` / `npm start`     | Production build (standalone output) and serve                                          |
| `npm run lint`                    | ESLint (Next.js rules), zero warnings allowed                                           |
| `npm run format` / `format:check` | Prettier with Tailwind class sorting                                                    |
| `npm run typecheck`               | Generate route types, then `tsc --noEmit`                                               |
| `npm test`                        | Vitest with Testing Library (jsdom)                                                     |
| `npm run check`                   | Lint, typecheck and tests together                                                      |
| `npm run e2e`                     | Playwright end-to-end tests against a running stack (see below)                         |
| `npm run api:types`               | Regenerate `src/lib/api/schema.d.ts` from `../ZyroCommerce-server/openapi/openapi.json` |

## End-to-end tests

Playwright tests in `e2e/` drive a running stack (storefront, API and a database with the demo catalogue, e.g. `docker compose up` in the server repo) on a phone and a desktop screen. They place real orders, so never point them at the live shop.

```bash
E2E_BASE_URL=http://localhost:3000 \
E2E_ADMIN_EMAIL=you@example.test E2E_ADMIN_PASSWORD='…' \
npm run e2e -- --trace off
```

Without the admin variables the admin tests are skipped. Checkout allows 10 orders per IP every 10 minutes, so restart the API (or wait) between many runs.

## Environment variables

| Variable                 | Where                     | Required                   | Purpose                                                                                                                                                                                                      |
| ------------------------ | ------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`    | Browser, inlined at build | In production (https only) | Public API origin. Defaults to `http://localhost:4000` in development                                                                                                                                        |
| `API_INTERNAL_URL`       | Server only               | No                         | API origin reachable from the Next.js server, e.g. `http://api:4000` in Docker                                                                                                                               |
| `NEXT_PUBLIC_SITE_URL`   | Inlined at build          | In production              | The storefront's public origin, for canonical links, `sitemap.xml` and product structured data. Defaults to `http://localhost:3000`                                                                          |
| `NEXT_PUBLIC_MEDIA_URL`  | Inlined at build          | No                         | Where product photos are served from when not the API's `/media` folder (must match the API's `MEDIA_PUBLIC_URL`; for Cloudinary `https://res.cloudinary.com/<cloud>/image/upload`). Allowed in `next/image` |
| `NEXT_PUBLIC_SENTRY_DSN` | Inlined at build          | No                         | Sentry error tracking (D-10); off when empty, and then none of the SDK is shipped. Its ingest host is added to the CSP                                                                                       |

Never put a secret in a `NEXT_PUBLIC_` variable: it ships to every browser.

## Talking to the API

`src/lib/api/schema.d.ts` is generated from the API's OpenAPI document, so request and response types always match the server's zod schemas. After an API change:

```bash
npm run api:types
```

Use `serverApi` (`src/lib/api/server.ts`) in Server Components and `browserApi` (`src/lib/api/browser.ts`) in Client Components. Both send cookies. Hiding a button here is only for the user's convenience: the API checks every permission itself.

## Storefront pages

| Page                            | What it does                                                                                                                                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                             | Home, built from Sumaiya's design (A-94): hero with a turning jersey, team finder, new-in rail with category tabs and sort, categories, best sellers with quick add by size, how ordering works, delivery fee calculator, order tracking and help links |
| `/policies/[slug]`              | Delivery, returns, privacy and terms pages (FR-20). They show a "text coming" notice until the policy texts arrive (A-95)                                                                                                                               |
| `/shop`                         | Listing with search (`q`), filters (category, league, team, size, price in taka, in stock), sort and pages. Filters live in the URL, so results can be shared                                                                                           |
| `/products/[slug]`              | Gallery, size picker with stock status (never counts), size chart, delivery fees, WhatsApp button and Product structured data                                                                                                                           |
| `/cart`                         | Cart with quantity changes, problem lines (sold out, not enough stock) and the discount code box (also at checkout)                                                                                                                                     |
| `/checkout`                     | Guest or signed-in Cash on Delivery checkout with division, district and upazila pickers; delivery fee and total come from the API                                                                                                                      |
| `/orders/track`                 | Confirmation and tracking: by the emailed link (secret in the URL fragment) or by order number and phone; shows the courier and tracking id once booked                                                                                                 |
| `/account/orders/[orderNumber]` | A signed-in customer's order                                                                                                                                                                                                                            |
| `/admin/settings/delivery`      | Delivery fees by district and the free-delivery amount (needs the Manage settings permission)                                                                                                                                                           |
| `/sitemap.xml`, `/robots.txt`   | Built per request from the API, cached for hours                                                                                                                                                                                                        |

Storefront pages live in the `src/app/(store)` route group, which adds the shop header, ticker and footer from the homepage design (`src/components/home`, styles in `src/app/(store)/twelfth.css`, every rule scoped under `.tw`). Animations use Framer Motion inside `MotionConfig reducedMotion="user"`, so they stop for visitors who prefer reduced motion. Build class names with `cn()`, not template strings: the Tailwind Prettier plugin trims the leading space in `` `a${x ? ' b' : ''}` ``; admin pages do not use it. A bottom bar (`src/components/home/bottom-nav.tsx`, A-101) is an app-style tab bar on phones and a dock that slides up after scrolling on larger screens; it is hidden on checkout. Live offers show in the offer bar above the ticker, a homepage band after the hero, product badges, the cart and checkout (`src/components/offers`); countdowns share one timer and stop at zero. Catalogue data is fetched on the server with `'use cache'` (about a minute) inside `<Suspense>`, so the build never calls the API. The cart lives on the API (`CartProvider` in `src/lib/cart/use-cart.tsx` mirrors it). Checkout sends one idempotency key per attempt and keeps it on network errors, so pressing Place order again can never create a second order.

## Sign-in pages

| Page                                                              | What it does                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------------------- |
| `/login`                                                          | Customer sign-in with Google or an emailed link                      |
| `/auth/verify`                                                    | Opened from the email link; the shopper presses Sign in to use it    |
| `/account`                                                        | Profile and signed-in devices, each of which can be signed out       |
| `/admin/login`, `/admin/forgot-password`, `/admin/reset-password` | Admin and staff sign-in and password reset                           |
| `/admin`                                                          | Admin home (placeholder) showing the signed-in account's permissions |

`browserApi` handles the API's session rules for you (`src/lib/api/session-fetch.ts`): it adds the `x-csrf-token` header to POST, PUT, PATCH and DELETE, refreshes an expired session once and retries, and shares one refresh between parallel requests. Pages that need sign-in load the session in the browser (`CustomerSessionProvider`), because the session cookies belong to the API host. The storefront and API must be on the same site (for example `shop.com` and `api.shop.com`) for the SameSite=Strict cookies to be sent.

## Admin pages

Signed-in admin pages live in `src/app/admin/(panel)`, wrapped by `AdminShell` (`src/components/admin/admin-shell.tsx`), which loads the staff member once and shows only the links their permissions allow. The API checks every permission again.

| Page                                                       | Permission                | What                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin/orders`                                            | View orders               | Search, status filter, phone-check queue, bulk status change                                                                                                                     |
| `/admin/orders/[id]`                                       | View orders               | Details, next step, phone check, delivery (book courier, tracking id), cash, refunds, history; `/invoice` prints                                                                 |
| `/admin/orders/new`                                        | Create manual orders      | Phone and walk-in orders priced by the API                                                                                                                                       |
| `/admin/customers`, `/admin/customers/[id]`                | View customers            | Order history, notes, block and unblock                                                                                                                                          |
| `/admin/products`                                          | Manage products           | Search, status filter, CSV download, new product                                                                                                                                 |
| `/admin/products/[id]`                                     | Manage products           | Details, publish/archive/duplicate, sizes, photos; stock changes and history with Manage stock                                                                                   |
| `/admin/offers`, `/admin/offers/new`, `/admin/offers/[id]` | Manage offers and coupons | Offers (percent off, buy X get Y, 2 or 3 product bundles): rule, dates in Bangladesh time, products, banner, announcement bar and homepage switches; publish, unpublish, archive |
| `/admin/coupons`                                           | Manage offers and coupons | Coupon codes (percent or fixed, minimum order, dates, limits): create, edit, switch off, uses so far (A-102)                                                                     |
| `/admin/products/import`                                   | Manage products           | CSV import: check the file row by row, then import all rows or none (A-103)                                                                                                      |
| `/admin/stock`                                             | Manage stock              | Low-stock sizes and returned units to inspect                                                                                                                                    |
| `/admin/reports`                                           | Reports                   | KPI cards, sales by day, best sellers, stock-outs, CSV downloads                                                                                                                 |
| `/admin/staff`, `/admin/staff/[id]`                        | Manage staff              | Invite staff, switch permissions, switch accounts off, activity                                                                                                                  |
| `/admin/audit`                                             | Manage staff              | Audit log with filters kept in the URL                                                                                                                                           |
| `/admin/settings`                                          | Manage settings           | Shop details, Cash on Delivery, notifications, order rules, courier mode                                                                                                         |
| `/admin/settings/delivery`                                 | Manage settings           | Delivery fees                                                                                                                                                                    |

Form checks and taka-to-paisa conversion are in `src/lib/admin/forms.ts` (unit tested).

## UI components

shadcn/ui components live in `src/components/ui` and are owned by this repo. `input.tsx` and `label.tsx` were written by hand in the same style because the registry could not be reached; `npx shadcn add input label` can replace them. Add more with:

```bash
npx shadcn@4.23.1 add <component>
```

`components.json` holds the shadcn settings. Theme tokens are CSS variables in `src/app/globals.css`.

## Next.js version note

This project uses Next.js 16.4 with Cache Components enabled. `AGENTS.md` (written by Next.js) points to the version-matched docs in `node_modules/next/dist/docs/`; read those before relying on older Next.js knowledge.
