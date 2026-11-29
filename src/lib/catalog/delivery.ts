import type { ShopInfo } from './types';

/** Short delivery-fee lines for product pages, e.g. "Dhaka: ৳80" and "Rest of Bangladesh: ৳130". */
export function summariseDelivery(
  info: Pick<ShopInfo, 'rules'> & Partial<ShopInfo>,
): { label: string; fee: number }[] {
  const lowestFee = new Map<string, number>();
  for (const rule of info.rules) {
    if (rule.minOrderValue !== 0) continue;
    const label = rule.districtName ?? 'Rest of Bangladesh';
    lowestFee.set(label, Math.min(rule.fee, lowestFee.get(label) ?? Number.POSITIVE_INFINITY));
  }
  return [...lowestFee]
    .map(([label, fee]) => ({ label, fee }))
    .sort((a, b) =>
      a.label === 'Rest of Bangladesh'
        ? 1
        : b.label === 'Rest of Bangladesh'
          ? -1
          : a.label.localeCompare(b.label),
    );
}

/**
 * WhatsApp click-to-chat link (wa.me): the number in full international format,
 * digits only. Returns null when the stored number is not usable.
 */
export function whatsappHref(number: string | null, message: string): string | null {
  if (!number) return null;
  const digits = number.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** JSON for a <script type="application/ld+json"> tag; "<" is escaped so the data cannot close the tag. */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
