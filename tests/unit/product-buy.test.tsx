import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProductDetail } from '@/lib/catalog/types';

const add = vi.fn();
const toast = vi.fn();
const push = vi.fn();
vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => ({ add: (...args: unknown[]) => add(...args) as unknown, cart: null }),
}));
vi.mock('@/components/home/toast', () => ({ useToast: () => toast }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/wishlist/use-wishlist', () => ({
  useWishlist: () => ({ isSaved: () => false, toggle: vi.fn() }),
}));

const { ProductBuy, stockLine } = await import('@/components/catalog/product-buy');

beforeEach(() => {
  add.mockReset();
  toast.mockReset();
  push.mockReset();
});

const variant = (
  size: string,
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK',
  price = 150_000,
) => ({
  id: `v-${size}`,
  sku: `SKU-${size}`,
  size,
  colour: 'Blue',
  price,
  originalPrice: 180_000,
  stockStatus,
});

const product = {
  id: 'p1',
  slug: 'demo',
  name: 'Demo jersey',
  description: '',
  seoTitle: null,
  seoDescription: null,
  updatedAt: new Date().toISOString(),
  category: { name: 'Club', slug: 'club' },
  team: null,
  league: null,
  brand: null,
  images: [],
  variants: [
    variant('S', 'OUT_OF_STOCK'),
    variant('M', 'LOW_STOCK', 160_000),
    variant('L', 'IN_STOCK'),
  ],
  sizeChart: null,
  price: 150_000,
  originalPrice: 180_000,
  inStock: true,
  offer: null,
  printing: null,
} satisfies ProductDetail;

const WA = 'https://wa.me/8801700000000?text=Hi';

describe('ProductBuy', () => {
  it('keeps sold-out sizes visible and offers a WhatsApp enquiry for them', () => {
    render(<ProductBuy product={product} whatsapp={WA} />);
    fireEvent.click(screen.getByRole('radio', { name: 'S, sold out' }));
    expect(screen.getByText('Size S is sold out.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ask about a restock/ })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/8801700000000?text=') as string,
    );
    expect(screen.queryByRole('button', { name: /Add to cart/ })).toBeNull();
  });

  it('shows the chosen size price and "a few left", never a count', () => {
    const { container } = render(<ProductBuy product={product} whatsapp={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'M, only a few left' }));
    expect(screen.getByText('Only a few left in M')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add to cart · ৳1,600' })[0]).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d+ left/);
  });

  it('asks for a size first, then adds the chosen variant and quantity', async () => {
    add.mockResolvedValue({ ok: true });
    render(<ProductBuy product={product} whatsapp={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Select a size' }));
    expect(toast).toHaveBeenCalledWith('Please choose a size first');
    expect(add).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to cart · ৳3,000' })[0]!);
    expect(await screen.findByRole('dialog', { name: 'Added to cart' })).toBeInTheDocument();
    expect(add).toHaveBeenCalledWith('v-L', 2);
  });

  it('buy now adds the item and goes to checkout', async () => {
    add.mockResolvedValue({ ok: true });
    render(<ProductBuy product={product} whatsapp={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getByRole('button', { name: 'Buy now, pay on delivery' }));
    await vi.waitFor(() => {
      expect(push).toHaveBeenCalledWith('/checkout');
    });
  });

  it('shows the API message when adding fails', async () => {
    add.mockResolvedValue({ ok: false, message: 'We do not have that many in stock' });
    render(<ProductBuy product={product} whatsapp={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getAllByRole('button', { name: /Add to cart/ })[0]!);
    await vi.waitFor(() => {
      expect(toast).toHaveBeenCalledWith('We do not have that many in stock');
    });
  });
});

describe('name and number printing (R2-3)', () => {
  const printable = {
    ...product,
    printing: { price: 30_000, nameMaxLength: 12, numberMax: 99 },
  } satisfies ProductDetail;

  it('is not offered on jerseys without printing', () => {
    render(<ProductBuy product={product} whatsapp={null} />);
    expect(screen.queryByLabelText(/Add a name/)).toBeNull();
  });

  it('adds the print and its price to the cart', async () => {
    add.mockResolvedValue({ ok: true });
    render(<ProductBuy product={printable} whatsapp={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getByLabelText(/Add a name/));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: ' messi ' } });
    fireEvent.change(screen.getByLabelText(/^Number/), { target: { value: '1a0' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to cart · ৳1,800' })[0]!);
    await vi.waitFor(() => {
      expect(add).toHaveBeenCalledWith('v-L', 1, { name: 'MESSI', number: 10 });
    });
  });

  it('explains a print that cannot be made and does not add it', () => {
    render(<ProductBuy product={printable} whatsapp={null} />);
    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getByLabelText(/Add a name/));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'R9' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Use English letters for the name.');
    fireEvent.click(screen.getAllByRole('button', { name: /Add to cart/ })[0]!);
    expect(add).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('Use English letters for the name.');
  });
});

describe('stockLine', () => {
  it('describes stock without numbers', () => {
    expect(stockLine(null).text).toBe('Choose a size to see stock');
  });
});
