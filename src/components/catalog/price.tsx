import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

/** Price with the original price struck through when on sale. Amounts are paisa from the API. */
export function Price({
  price,
  originalPrice,
  className,
  size = 'md',
}: {
  price: number;
  originalPrice: number;
  className?: string;
  size?: 'md' | 'lg';
}) {
  const onSale = price < originalPrice;
  return (
    <p className={cn('flex flex-wrap items-baseline gap-2', className)}>
      <span className={cn('font-semibold', size === 'lg' ? 'text-2xl' : 'text-base')}>
        {onSale ? <span className="sr-only">Sale price </span> : null}
        {formatTaka(price)}
      </span>
      {onSale ? (
        <span className="text-muted-foreground text-sm line-through">
          <span className="sr-only">Was </span>
          {formatTaka(originalPrice)}
        </span>
      ) : null}
    </p>
  );
}
