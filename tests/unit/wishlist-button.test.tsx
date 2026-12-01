import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toggle = vi.fn();
const toast = vi.fn();
let saved = false;
vi.mock('@/lib/wishlist/use-wishlist', () => ({
  useWishlist: () => ({ isSaved: () => saved, toggle: (id: string) => toggle(id) as unknown }),
}));
vi.mock('@/components/home/toast', () => ({ useToast: () => toast }));

const { WishlistButton } = await import('@/components/wishlist/wishlist-button');

beforeEach(() => {
  toggle.mockReset();
  toast.mockReset();
  saved = false;
});

describe('WishlistButton', () => {
  it('saves the product and says so', async () => {
    toggle.mockResolvedValue({ ok: true, saved: true });
    render(<WishlistButton productId="p1" productName="Demo jersey" />);
    const button = screen.getByRole('button', { name: 'Save Demo jersey to your wishlist' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(toggle).toHaveBeenCalledWith('p1');
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith('Saved to your wishlist');
    });
  });

  it('shows a saved product as pressed and the inline button says it is saved', () => {
    saved = true;
    render(<WishlistButton productId="p1" productName="Demo jersey" />);
    expect(screen.getByRole('button', { name: /Save Demo jersey/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    render(<WishlistButton productId="p1" productName="Demo jersey" variant="inline" />);
    expect(screen.getByRole('button', { name: 'Saved to wishlist' })).toBeInTheDocument();
  });

  it('shows the API message when saving fails, and nothing when sending to log in', async () => {
    toggle.mockResolvedValueOnce({ ok: false, message: 'You can save up to 100 products.' });
    render(<WishlistButton productId="p1" productName="Demo jersey" variant="inline" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save to wishlist' }));
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith('You can save up to 100 products.');
    });
    toggle.mockResolvedValueOnce({ ok: false, signIn: true });
    fireEvent.click(screen.getByRole('button', { name: 'Save to wishlist' }));
    await waitFor(() => {
      expect(toggle).toHaveBeenCalledTimes(2);
    });
    expect(toast).toHaveBeenCalledTimes(1);
  });
});
