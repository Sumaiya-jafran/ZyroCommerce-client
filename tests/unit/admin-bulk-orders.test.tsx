import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const GET = vi.fn();
const POST = vi.fn();
vi.mock('@/lib/api/browser', () => ({
  browserApi: {
    GET: (...a: unknown[]) => GET(...a) as unknown,
    POST: (...a: unknown[]) => POST(...a) as unknown,
  },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const { BulkBar } = await import('@/components/admin/order-list');

const ids = ['0190a000-0000-7000-8000-000000000001', '0190a000-0000-7000-8000-000000000002'];

beforeEach(() => {
  GET.mockReset();
  POST.mockReset();
  GET.mockResolvedValue({
    data: {
      items: [
        { provider: 'MOCK', label: 'Mock courier', canSimulate: true, connected: true },
        { provider: 'PATHAO', label: 'Pathao', canSimulate: false, connected: false },
      ],
    },
  });
});

describe('BulkBar', () => {
  it('lets a viewer print and download, but not change or book orders', () => {
    render(
      <BulkBar ids={ids} canUpdate={false} canShip={false} onClear={vi.fn()} onDone={vi.fn()} />,
    );
    expect(screen.getByText('2 orders selected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Print invoices' })).toHaveAttribute(
      'href',
      `/admin/orders/invoices?ids=${ids.join(',')}`,
    );
    expect(screen.getByRole('button', { name: 'Download CSV' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /with courier/ })).not.toBeInTheDocument();
    expect(GET).not.toHaveBeenCalled();
  });

  it('downloads the CSV of the selected orders', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    POST.mockResolvedValue({
      data: new Blob(['a,b']),
      response: new Response(null, {
        headers: {
          'content-disposition': 'attachment; filename="zyrocommerce-orders-2026-12-02.csv"',
        },
      }),
    });
    render(
      <BulkBar ids={ids} canUpdate={false} canShip={false} onClear={vi.fn()} onDone={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    expect(await screen.findByText('Downloaded 2 orders as CSV.')).toBeInTheDocument();
    expect(POST).toHaveBeenCalledWith('/admin/orders/export', {
      body: { orderIds: ids },
      parseAs: 'blob',
    });
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it('books the selected orders and names the ones that failed', async () => {
    POST.mockResolvedValue({
      data: {
        results: [
          { orderId: ids[0], orderNumber: 'ZC-1001', outcome: 'BOOKED' },
          {
            orderId: ids[1],
            orderNumber: 'ZC-1002',
            outcome: 'ERROR',
            code: 'ORDER_NOT_SHIPPABLE',
            message: 'Confirm the order first.',
          },
        ],
      },
    });
    const onDone = vi.fn();
    render(<BulkBar ids={ids} canUpdate canShip onClear={vi.fn()} onDone={onDone} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Book 2 orders with courier' }));
    // A courier without keys is not offered for booking.
    expect(screen.queryByRole('option', { name: 'Pathao' })).not.toBeInTheDocument();
    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledWith({
        tone: 'error',
        text: 'Booked 1. Not booked: ZC-1002 (Confirm the order first.)',
      });
    });
    expect(POST).toHaveBeenCalledWith('/admin/orders/bulk-shipments', {
      body: { orderIds: ids, courier: 'MOCK' },
    });
  });
});
