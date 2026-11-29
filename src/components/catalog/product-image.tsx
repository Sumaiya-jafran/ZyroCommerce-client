import Image from 'next/image';

import { cn } from '@/lib/utils';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * True for images next/image should not optimise: SVG drawings (demo data), and photos served
 * from this machine during local development, because the optimiser refuses local addresses
 * (dangerouslyAllowLocalIP, which we keep off). Uploads are already resized WebP.
 */
export function skipOptimiser(url: string): boolean {
  if (url.endsWith('.svg')) return true;
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false; // a relative path on this site
  }
}

/** Product photo. Real photos go through the optimiser; hosts are listed in next.config.ts. */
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
      unoptimized={skipOptimiser(image.url)}
      className={cn('bg-muted aspect-square w-full object-cover', className)}
    />
  );
}
