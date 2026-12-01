import { summariseDelivery } from './catalog/delivery';
import type { ShopInfo } from './catalog/types';
import { formatTaka } from './money';

/** The four policy pages the PRD requires (FR-20). Their wording comes from the shop (Q-26). */
export const POLICY_PAGES = [
  { slug: 'delivery', title: 'Delivery policy', short: 'Delivery' },
  { slug: 'returns', title: 'Return policy', short: 'Returns' },
  { slug: 'privacy', title: 'Privacy policy', short: 'Privacy' },
  { slug: 'terms', title: 'Terms and conditions', short: 'Terms' },
] as const;

export type PolicySlug = (typeof POLICY_PAGES)[number]['slug'];

/** A run of text; `placeholder` marks wording the shop owner still has to confirm (Q-26). */
export type PolicyPart = { text: string; placeholder?: true };
export type PolicySection = { id: string; heading: string; parts: PolicyPart[] };

type ShopFacts = Pick<
  ShopInfo,
  'rules' | 'freeDeliveryThreshold' | 'contactEmail' | 'contactPhone' | 'address'
>;

const t = (text: string): PolicyPart => ({ text });
const ph = (text: string): PolicyPart => ({ text, placeholder: true });

function deliveryCharges(info: ShopFacts | null): PolicyPart[] {
  const parts: PolicyPart[] = [
    t(
      'Charges depend on your district and order value, and are shown at checkout before you place the order.',
    ),
  ];
  const lines = info ? summariseDelivery(info) : [];
  if (lines.length > 0) {
    parts.push(
      t(` Current charges: ${lines.map((l) => `${l.label} ${formatTaka(l.fee)}`).join(', ')}.`),
    );
  }
  if (info?.freeDeliveryThreshold != null) {
    parts.push(t(` Orders of ${formatTaka(info.freeDeliveryThreshold)} or more ship free.`));
  } else if (!info) {
    parts.push(t(' Orders over '), ph('[free-delivery threshold]'), t(' ship free.'));
  }
  return parts;
}

/**
 * Template wording from the design (J-Policy), filled with live shop data where the API has it:
 * delivery fees, the free-delivery threshold and the contact email. Anything else stays a
 * highlighted placeholder until the shop owner confirms it.
 */
export function policySections(slug: PolicySlug, info: ShopFacts | null): PolicySection[] {
  const email = info?.contactEmail ? t(info.contactEmail) : ph('[contact email]');
  const raw: Record<PolicySlug, [string, PolicyPart[]][]> = {
    delivery: [
      [
        'Where we deliver',
        [
          t(
            'We deliver across Bangladesh through our courier partners. Remote areas may take longer.',
          ),
        ],
      ],
      ['Delivery charges', deliveryCharges(info)],
      [
        'Delivery times',
        [
          t('Inside Dhaka: '),
          ph('[X–Y working days]'),
          t('. Outside Dhaka: '),
          ph('[X–Y working days]'),
          t('. Times start after we confirm your order by phone.'),
        ],
      ],
      [
        'Order confirmation',
        [
          t('We call the phone number on your order before shipping. If we can’t reach you after '),
          ph('[number]'),
          t(' attempts, the order is put on hold.'),
        ],
      ],
      [
        'Cash on Delivery',
        [
          t('Pay the courier in cash when the parcel arrives. '),
          ph('[Whether customers can check the parcel before paying — shop to confirm]'),
          t('.'),
        ],
      ],
      [
        'Tracking',
        [
          t(
            'Use your order number and phone number on the Track order page, or the secure link in your confirmation email.',
          ),
        ],
      ],
    ],
    returns: [
      [
        'Eligibility',
        [
          t('You can return or exchange items within '),
          ph('[X days]'),
          t(' of delivery if they are unworn, unwashed and have their tags attached.'),
        ],
      ],
      [
        'Size exchanges',
        [
          t('Wrong size? Ask for an exchange and we’ll swap it if your size is in stock. '),
          ph('[Who pays exchange delivery — shop to confirm]'),
          t('.'),
        ],
      ],
      [
        'Items we can’t take back',
        [
          t('Jerseys printed with a name or number, unless they arrive faulty, and '),
          ph('[any other exclusions, e.g. sale items]'),
          t('.'),
        ],
      ],
      [
        'How to start a return',
        [
          t(
            'Message us on WhatsApp with your order number and photos of the item. We’ll arrange pickup or tell you where to send it.',
          ),
        ],
      ],
      [
        'Refunds',
        [
          t('Refunds for Cash on Delivery orders are paid by '),
          ph('[refund method, e.g. bKash or bank transfer]'),
          t(' within '),
          ph('[X working days]'),
          t(' after we receive and check the item.'),
        ],
      ],
      [
        'Damaged or wrong items',
        [
          t('Tell us within '),
          ph('[X hours]'),
          t(' of delivery with photos and we’ll replace or refund at no cost to you.'),
        ],
      ],
    ],
    privacy: [
      [
        'What we collect',
        [
          t(
            'Your name, phone number, optional email, delivery address and order details. If you log in with Google, we receive your name and email from Google.',
          ),
        ],
      ],
      [
        'Why we use it',
        [
          t(
            'To process and deliver your orders, confirm them by phone, send order updates, and give support.',
          ),
        ],
      ],
      [
        'Who we share it with',
        [
          t(
            'Only the courier delivering your order and the services that run the store (for example email delivery). We never sell your data.',
          ),
        ],
      ],
      [
        'How long we keep it',
        [
          t('Order records are kept for '),
          ph('[retention period]'),
          t(' for accounting and support.'),
        ],
      ],
      [
        'Your choices',
        [
          t('You can ask for a copy of your data or for it to be deleted by contacting '),
          email,
          t('. We handle these requests manually.'),
        ],
      ],
      [
        'Cookies',
        [
          t('We use essential cookies for your cart and login session. '),
          ph('[Analytics cookies, if any]'),
          t('.'),
        ],
      ],
    ],
    terms: [
      [
        'Orders',
        [
          t(
            'An order is accepted once we confirm it by phone. We may cancel orders we can’t confirm or that look fraudulent.',
          ),
        ],
      ],
      [
        'Prices',
        [
          t(
            'Prices are in Bangladeshi taka and are confirmed by our system at checkout. If a price shown is wrong, we’ll contact you before shipping.',
          ),
        ],
      ],
      [
        'Stock',
        [
          // D-03: Cash on Delivery stock is reserved when the order is created, not at confirmation.
          t(
            'Items are reserved for you when you place your order. If we can’t ship something, we’ll let you know and you won’t pay for it.',
          ),
        ],
      ],
      [
        'Payment',
        [t('We accept Cash on Delivery. Online payment will be added in a later release.')],
      ],
      [
        'Accounts',
        [
          t(
            'You can use the store as a guest. If you create an account, keep access to your email or Google account secure.',
          ),
        ],
      ],
      [
        'Governing law',
        [ph('[Governing law and jurisdiction — confirm with the shop owner]'), t('.')],
      ],
    ],
  };

  const sections = raw[slug].map(([heading, parts], i) => ({
    id: `${slug}-${String(i + 1)}`,
    heading,
    parts,
  }));

  const contact = [info?.contactPhone, info?.contactEmail, info?.address].filter((v): v is string =>
    Boolean(v),
  );
  if (contact.length > 0) {
    sections.push({
      id: `${slug}-contact`,
      heading: 'Contact us',
      parts: [t(contact.join(' · '))],
    });
  }
  return sections;
}
