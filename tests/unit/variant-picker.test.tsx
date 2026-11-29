import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { VariantPicker } from '@/components/catalog/variant-picker';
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
});
