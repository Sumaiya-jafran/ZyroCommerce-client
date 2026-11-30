'use client';

import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

/**
 * Discount code field for the cart and checkout (A-102). One code per order; it applies after
 * offers and never to delivery. The API checks the code again at checkout.
 */
export function CouponBox({ className }: { className?: string }) {
  const { cart, applyCoupon, removeCoupon } = useCart();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const coupon = cart?.coupon ?? null;

  const run = async (action: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.message ?? 'That did not work. Please try again.');
    return result.ok;
  };

  const submit = () => {
    if (code.trim().length < 3) return;
    void run(() => applyCoupon(code.trim())).then((ok) => {
      if (ok) setCode('');
    });
  };

  if (coupon) {
    return (
      <div className={cn('flex flex-col gap-1.5 text-sm', className)}>
        <div className="flex items-center justify-between gap-3">
          <span>
            Code <b className="font-mono tracking-wide">{coupon.code}</b>
          </span>
          {coupon.problem === null ? (
            <span className="font-medium text-emerald-800 dark:text-emerald-300">
              −{formatTaka(coupon.discount)}
            </span>
          ) : null}
        </div>
        {coupon.message ? (
          <p role="status" className="text-amber-800 dark:text-amber-300">
            {coupon.message}
          </p>
        ) : null}
        <button
          type="button"
          className="text-muted-foreground w-fit text-xs underline underline-offset-2"
          disabled={busy}
          onClick={() => void run(removeCoupon)}
        >
          Remove code
        </button>
        {error ? <p className="text-destructive text-xs">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        Discount code
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={code}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="e.g. WINTER10"
          className="uppercase"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            setCode(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            // Inside the checkout form, Enter applies the code instead of placing the order.
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy || code.trim().length < 3}
          onClick={submit}
        >
          {busy ? 'Checking…' : 'Apply'}
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
