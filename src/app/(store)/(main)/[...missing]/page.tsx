import { notFound } from 'next/navigation';

/**
 * Any storefront address that matches no page. Calling notFound() here shows the store's own 404
 * (with header and footer) instead of the bare app-wide one.
 */
// This page never renders (it always throws notFound), so there is no instant UI to validate.
export const instant = false;

export default function MissingPage() {
  notFound();
}
