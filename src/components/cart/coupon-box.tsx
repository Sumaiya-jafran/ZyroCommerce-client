'use client';

import { useId, useState } from 'react';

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
      <div className={cn('coupon', className)}>
        <div className="srow">
          <span>
            Code <b className="coupon-code">{coupon.code}</b>
          </span>
          {coupon.problem === null ? (
            <strong className="save">−{formatTaka(coupon.discount)}</strong>
          ) : null}
        </div>
        {coupon.message ? (
          <p role="status" className="coupon-msg">
            {coupon.message}
          </p>
        ) : null}
        <button
          type="button"
          className="linkbtn"
          style={{ alignSelf: 'flex-start', minHeight: 0, padding: 0, fontSize: 13 }}
          disabled={busy}
          onClick={() => void run(removeCoupon)}
        >
          Remove code
        </button>
        {error ? <p className="coupon-err">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className={cn('coupon', className)}>
      <label htmlFor={id} className="coupon-l">
        Discount code
      </label>
      <div className="coupon-row">
        <input
          id={id}
          className="inp-s"
          value={code}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="e.g. WINTER10"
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
        <button
          type="button"
          className="btn btn-o"
          disabled={busy || code.trim().length < 3}
          onClick={submit}
        >
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="coupon-err">
          {error}
        </p>
      ) : null}
    </div>
  );
}
