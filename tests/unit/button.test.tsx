import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('renders an accessible button with variant data attributes', () => {
    render(<Button variant="outline">Add to cart</Button>);
    const button = screen.getByRole('button', { name: 'Add to cart' });
    expect(button).toHaveAttribute('data-variant', 'outline');
    expect(button.className).toContain('border');
  });

  it('merges conflicting Tailwind classes in favour of the caller', () => {
    render(<Button className="px-8">Pay</Button>);
    const button = screen.getByRole('button', { name: 'Pay' });
    expect(button.className).toContain('px-8');
    expect(button.className).not.toContain('px-4');
  });
});
