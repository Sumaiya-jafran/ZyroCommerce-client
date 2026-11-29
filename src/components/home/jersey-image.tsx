import Image from 'next/image';

import { skipOptimiser } from '@/components/catalog/product-image';

/**
 * A jersey picture sized by its box (contain by default). Real product photos go through the optimiser;
 * the design's sample pictures in /public are used when a product has no photo yet.
 */
export function JerseyImage({
  src,
  alt,
  sizes,
  priority = false,
  className,
  fit = 'contain',
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  fit?: 'contain' | 'cover';
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={skipOptimiser(src)}
      className={className}
      style={{ objectFit: fit }}
    />
  );
}
