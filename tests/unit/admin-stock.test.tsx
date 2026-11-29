import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/browser', () => ({
  browserApi: { POST: (...args: unknown[]) => post(...args) as unknown },
}));

const { StockAdjust } = await import('@/components/admin/stock-tools');

beforeEach(() => {
  post.mockReset();
});

const fill = (label: RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

describe('StockAdjust', () => {
  it('checks the note before calling the API', async () => {
    render(
      <StockAdjust
        variantId="0190f6a8-0000-7000-8000-000000000001"
        stockQty={2}
        onDone={vi.fn()}
      />,
    );
    fill(/^Units/, '3');
    fill(/^Note/, 'ok');
    fireEvent.click(screen.getByRole('button', { name: 'Save stock change' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a short note');
    expect(post).not.toHaveBeenCalled();
  });

  it('sends the change and reports the new level', async () => {
    post.mockResolvedValue({ data: { stockQty: 5 } });
    const onDone = vi.fn();
    render(
      <StockAdjust variantId="0190f6a8-0000-7000-8000-000000000001" stockQty={2} onDone={onDone} />,
    );
    fill(/^Units/, '3');
    fill(/^Note/, 'Invoice 42');
    fireEvent.click(screen.getByRole('button', { name: 'Save stock change' }));
    await vi.waitFor(() => {
      expect(onDone).toHaveBeenCalledWith(5);
    });
    expect(post).toHaveBeenCalledWith('/admin/inventory/variants/{id}/adjust', {
      params: { path: { id: '0190f6a8-0000-7000-8000-000000000001' } },
      body: { qty: 3, reason: 'RESTOCK', note: 'Invoice 42' },
    });
  });

  it('shows the API message when the change is refused', async () => {
    post.mockResolvedValue({
      error: { error: { code: 'INSUFFICIENT_STOCK', message: 'Stock cannot go below zero' } },
    });
    render(
      <StockAdjust
        variantId="0190f6a8-0000-7000-8000-000000000001"
        stockQty={9}
        onDone={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'DAMAGE' } });
    fill(/^Units/, '1');
    fill(/^Note/, 'Torn seam');
    fireEvent.click(screen.getByRole('button', { name: 'Save stock change' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Stock cannot go below zero');
  });
});
