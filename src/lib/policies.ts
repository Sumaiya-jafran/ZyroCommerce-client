/** The four policy pages the PRD requires (FR-20). Their wording comes from the shop (Q-26). */
export const POLICY_PAGES = [
  { slug: 'delivery', title: 'Delivery policy', short: 'Delivery' },
  { slug: 'returns', title: 'Return policy', short: 'Returns' },
  { slug: 'privacy', title: 'Privacy policy', short: 'Privacy' },
  { slug: 'terms', title: 'Terms and conditions', short: 'Terms' },
] as const;

export type PolicySlug = (typeof POLICY_PAGES)[number]['slug'];
