import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const GET = vi.fn();
const PUT = vi.fn();
const toast = vi.fn();
let session: { status: string; user: { id: string } | null } = { status: 'signedOut', user: null };

vi.mock('@/lib/api/browser', () => ({
  browserApi: {
    GET: (...a: unknown[]) => GET(...a) as unknown,
    PUT: (...a: unknown[]) => PUT(...a) as unknown,
    DELETE: vi.fn(),
  },
}));
vi.mock('@/lib/auth/use-customer-session', () => ({ useCustomerSession: () => session }));
vi.mock('@/components/home/toast', () => ({ useToast: () => toast }));

const { ProductReviews } = await import('@/components/reviews/product-reviews');
const { Stars } = await import('@/components/reviews/stars');

const initial = {
  summary: { average: 4.5, count: 2, stars: [0, 0, 0, 1, 1] },
  items: [
    {
      id: '0190a000-0000-7000-8000-000000000001',
      rating: 5,
      body: 'Perfect fit',
      authorName: 'Ayesha K.',
      createdAt: '2026-11-30T10:00:00.000Z',
    },
  ],
  page: 1,
  pageSize: 6,
  total: 2,
};

const props = { productId: 'p1', productName: 'Demo jersey', slug: 'demo', initial };

beforeEach(() => {
  GET.mockReset();
  PUT.mockReset();
  toast.mockReset();
  session = { status: 'signedOut', user: null };
});

describe('Stars', () => {
  it('reads the rating out', () => {
    render(<Stars value={4.5} />);
    expect(screen.getByRole('img', { name: '4.5 out of 5 stars' })).toBeInTheDocument();
  });
});

describe('ProductReviews', () => {
  it('shows the summary and approved reviews, and asks signed-out shoppers to log in', () => {
    render(<ProductReviews {...props} />);
    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByText('Based on 2 reviews')).toBeInTheDocument();
    expect(screen.getByText('Perfect fit')).toBeInTheDocument();
    expect(screen.getByText('Ayesha K.', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in to review it' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fproducts%2Fdemo%23reviews',
    );
    expect(screen.getByRole('button', { name: 'Show more reviews' })).toBeInTheDocument();
  });

  it('explains when the customer cannot review yet', async () => {
    session = { status: 'signedIn', user: { id: 'u1' } };
    GET.mockResolvedValue({ data: { canReview: false, review: null } });
    render(<ProductReviews {...props} />);
    expect(await screen.findByText(/once an order with it has been delivered/)).toBeInTheDocument();
  });

  it('checks the form, then sends the review for approval', async () => {
    session = { status: 'signedIn', user: { id: 'u1' } };
    GET.mockResolvedValue({ data: { canReview: true, review: null } });
    PUT.mockResolvedValue({
      data: {
        canReview: true,
        review: {
          id: '0190a000-0000-7000-8000-000000000002',
          rating: 4,
          body: 'Good shirt, runs a bit small',
          authorName: 'Rahim U.',
          status: 'PENDING',
          createdAt: '2026-12-01T10:00:00.000Z',
          updatedAt: '2026-12-01T10:00:00.000Z',
        },
      },
    });
    render(<ProductReviews {...props} />);
    const send = await screen.findByRole('button', { name: 'Send review' });
    fireEvent.click(send);
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose from 1 to 5 stars.');
    fireEvent.click(screen.getByRole('radio', { name: /4 stars/ }));
    fireEvent.change(screen.getByLabelText('Your review'), { target: { value: 'short' } });
    fireEvent.click(send);
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 10 characters');
    fireEvent.change(screen.getByLabelText('Your review'), {
      target: { value: '  Good shirt, runs a bit small ' },
    });
    fireEvent.click(send);
    await waitFor(() => {
      expect(PUT).toHaveBeenCalledWith('/account/reviews/{productId}', {
        params: { path: { productId: 'p1' } },
        body: { rating: 4, body: 'Good shirt, runs a bit small' },
      });
    });
    expect(await screen.findByText(/Waiting for approval/)).toBeInTheDocument();
  });
});
