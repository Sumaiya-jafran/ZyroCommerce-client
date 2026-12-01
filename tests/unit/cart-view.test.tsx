import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Cart } from '@/lib/cart/types';

const state: { cart: Cart | null } = { cart: null };
const setQty = vi.fn();
const remove = vi.fn();
const add = vi.fn();
const applyCoupon = vi.fn();
const removeCoupon = vi.fn();
vi.mock('@/lib/cart/use-cart', () => ({
  useCart: () => ({
    cart: state.cart,
    status: 'ready',
    setQty: (...a: unknown[]) => setQty(...a) as unknown,
    remove: (...a: unknown[]) => remove(...a) as unknown,
    add: (...a: unknown[]) => add(...a) as unknown,
    applyCoupon: (...a: unknown[]) => applyCoupon(...a) as unknown,
    removeCoupon: () => removeCoupon() as unknown,
  }),
}));

vi.mock('@/lib/auth/use-customer-session', () => ({
  useCustomerSession: () => ({ status: 'signedOut' }),
}));

const { CartView } = await import('@/components/cart/cart-view');

const line = (overrides: Partial<Cart['lines'][number]> = {}): Cart['lines'][number] => ({
  lineId: '22222222-2222-4222-8222-222222222222',
  variantId: '11111111-1111-4111-8111-111111111111',
  productName: 'Demo jersey',
  productSlug: 'demo-jersey',
  size: 'M',
  colour: 'Blue',
  image: null,
  qty: 2,
  unitPrice: 150_000,
  originalUnitPrice: 150_000,
  discount: 0,
  print: null,
  printUnitPrice: 0,
  printFee: 0,
  lineTotal: 300_000,
  offer: null,
  stockStatus: 'IN_STOCK',
  issue: null,
  ...overrides,
});

const cart = (overrides: Partial<Cart> = {}): Cart => ({
  lines: [line()],
  itemCount: 2,
  subtotal: 300_000,
  discountTotal: 0,
  offers: [],
  coupon: null,
  deliveryFee: null,
  total: null,
  freeDeliveryThreshold: null,
  limits: { maxQtyPerVariant: 5, maxItemsPerOrder: 20 },
  canCheckout: true,
  ...overrides,
});

beforeEach(() => {
  setQty.mockReset().mockResolvedValue({ ok: true });
  remove.mockReset().mockResolvedValue({ ok: true });
  add.mockReset().mockResolvedValue({ ok: true });
  applyCoupon.mockReset().mockResolvedValue({ ok: true });
  removeCoupon.mockReset().mockResolvedValue({ ok: true });
});

describe('CartView', () => {
  it('shows an empty state', () => {
    state.cart = cart({ lines: [], itemCount: 0, subtotal: 0, canCheckout: false });
    render(<CartView />);
    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument();
  });

  it('lists lines and links to checkout', () => {
    state.cart = cart();
    render(<CartView />);
    expect(screen.getByRole('link', { name: 'Demo jersey' })).toHaveAttribute(
      'href',
      '/products/demo-jersey',
    );
    expect(screen.getByRole('link', { name: 'Checkout as guest' })).toHaveAttribute(
      'href',
      '/checkout',
    );
    expect(screen.getByRole('link', { name: 'Log in for faster checkout' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fcheckout',
    );
    expect(screen.getAllByText('৳3,000').length).toBeGreaterThan(0);
  });

  it('estimates delivery from the cheapest fee', () => {
    state.cart = cart();
    render(<CartView minDeliveryFee={8_000} />);
    expect(screen.getByText('From ৳80')).toBeInTheDocument();
    expect(screen.getByText('৳3,080')).toBeInTheDocument();
  });

  it('changes quantity and removes lines', async () => {
    state.cart = cart();
    render(<CartView />);
    fireEvent.click(screen.getByRole('button', { name: 'Increase' }));
    await waitFor(() => {
      expect(setQty).toHaveBeenCalledWith(line().lineId, 3);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Demo jersey' }));
    await waitFor(() => {
      expect(remove).toHaveBeenCalledWith(line().lineId);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(add).toHaveBeenCalledWith(line().variantId, 2);
    });
  });

  it('shows a printed line with its print and price, and puts the print back on undo', async () => {
    const printed = line({
      print: { name: 'MESSI', number: 10 },
      printUnitPrice: 30_000,
      printFee: 60_000,
      lineTotal: 360_000,
    });
    state.cart = cart({ lines: [printed], subtotal: 360_000 });
    render(<CartView />);
    expect(screen.getByText('MESSI 10')).toBeInTheDocument();
    expect(screen.getByText(/\+৳300 each/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Demo jersey' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(add).toHaveBeenCalledWith(printed.variantId, 2, { name: 'MESSI', number: 10 });
    });
  });

  it('explains a problem line and blocks checkout', () => {
    state.cart = cart({ lines: [line({ issue: 'NOT_ENOUGH_STOCK' })], canCheckout: false });
    render(<CartView />);
    expect(screen.getByText(/lower the quantity/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Checkout as guest' })).toBeDisabled();
  });

  it('shows the API message when a change fails', async () => {
    setQty.mockResolvedValue({ ok: false, message: 'We do not have that many in stock' });
    state.cart = cart();
    render(<CartView />);
    fireEvent.click(screen.getByRole('button', { name: 'Decrease' }));
    expect(await screen.findByText('We do not have that many in stock')).toBeInTheDocument();
  });

  it('applies a discount code and shows why a code cannot be used', async () => {
    applyCoupon.mockResolvedValueOnce({ ok: false, message: 'This code is not valid' });
    state.cart = cart();
    const { rerender } = render(<CartView />);
    fireEvent.change(screen.getByLabelText('Discount code'), { target: { value: 'nope1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This code is not valid');
    expect(applyCoupon).toHaveBeenCalledWith('nope1');

    state.cart = cart({
      canCheckout: false,
      coupon: {
        code: 'WINTER10',
        discount: 0,
        problem: 'MIN_ORDER',
        message: 'Add ৳500 more to use this code',
        shortBy: 50_000,
      },
    });
    rerender(<CartView />);
    expect(screen.getByText('Add ৳500 more to use this code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Checkout as guest' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove code' }));
    await waitFor(() => {
      expect(removeCoupon).toHaveBeenCalled();
    });
  });
});
