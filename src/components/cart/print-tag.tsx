import { printText } from '@/lib/cart/types';
import { formatTaka } from '@/lib/money';

/** "Printed: MESSI 10 · +৳300 each" under a cart, checkout or order line (R2-3). */
export function PrintTag({
  print,
  each,
}: {
  print: { name: string | null; number: number | null };
  /** Printing price per item; left out where the price is not shown. */
  each?: number;
}) {
  return (
    <span className="print-tag">
      <span className="print-tag-l">Printed</span>
      <strong>{printText(print)}</strong>
      {each !== undefined && each > 0 ? <span> · +{formatTaka(each)} each</span> : null}
    </span>
  );
}
