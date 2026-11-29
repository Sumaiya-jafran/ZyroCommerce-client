import Image from 'next/image';

import { cn } from '@/lib/utils';

/**
 * Product photo. Local SVG drawings (demo data) skip the optimiser; real photos go through it.
 * Remote image hosts are added to next.config.ts when image storage is chosen (Q-27).
 */
export function ProductImage({
  image,
  sizes,
  priority = false,
  className,
}: {
  image: { url: string; altText: string; width: number; height: number } | null;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  if (!image) {
    return <div className={cn('bg-muted aspect-square w-full', className)} aria-hidden="true" />;
  }
  return (
    <Image
      src={image.url}
      alt={image.altText}
      width={image.width}
      height={image.height}
      sizes={sizes}
      priority={priority}
      unoptimized={image.url.endsWith('.svg')}
      className={cn('bg-muted aspect-square w-full object-cover', className)}
    />
  );
}
