import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const add = vi.fn();
vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => ({ add: (...args: unknown[]) => add(...args) as unknown }),
}));

const { VariantPicker } = await import('@/components/catalog/variant-picker');

beforeEach(() => {
  add.mockReset();
});
import type { ProductDetail } from '@/lib/catalog/types';

const variant = (
  size: string,
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK',
  price = 150_000,
) => ({
  id: crypto.randomUUID(),
  sku: `SKU-${size}`,
  size,
  colour: 'Blue',
  price,
  originalPrice: 180_000,
  stockStatus,
});

const product = {
  id: crypto.randomUUID(),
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
} satisfies ProductDetail;

describe('VariantPicker', () => {
  it('disables sold-out sizes and shows stock and price for the chosen size', () => {
    render(<VariantPicker product={product} />);
    expect(screen.getByRole('radio', { name: /^S.*sold out/ })).toBeDisabled();
    expect(screen.getByText('Choose a size')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'M' }));
    expect(screen.getByRole('radio', { name: 'M' })).toBeChecked();
    expect(screen.getByText('Only a few left')).toBeInTheDocument();
    expect(screen.getByText('৳1,600')).toBeInTheDocument();
  });

  it('never shows stock counts', () => {
    const { container } = render(<VariantPicker product={product} />);
    expect(container.textContent).not.toMatch(/\d+ left/);
  });

  it('asks for a size before adding, then adds the chosen variant', async () => {
    add.mockResolvedValue({ ok: true });
    render(<VariantPicker product={product} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText('Choose a size first.')).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText(/Added Demo jersey \(L\)/)).toBeInTheDocument();
    expect(add).toHaveBeenCalledWith(product.variants[2]?.id, 1);
    expect(screen.getByRole('link', { name: 'View cart' })).toHaveAttribute('href', '/cart');
  });

  it('shows the API message when adding fails', async () => {
    add.mockResolvedValue({ ok: false, message: 'We do not have that many in stock' });
    render(<VariantPicker product={product} />);
    fireEvent.click(screen.getByRole('radio', { name: 'M' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(await screen.findByText('We do not have that many in stock')).toBeInTheDocument();
  });
});
