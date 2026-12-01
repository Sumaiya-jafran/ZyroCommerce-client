'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';

import { skipOptimiser } from '@/components/catalog/product-image';
import { fallbackImage } from '@/lib/catalog/home';
import type { ProductDetail } from '@/lib/catalog/types';
import { cn } from '@/lib/utils';

/**
 * Product photos (design J-Product): thumbnails on the left (a row under the photo on phones) and
 * a large photo that zooms towards the pointer on hover. Products without photos show a sample
 * jersey so the layout holds.
 */
export function ProductGallery({
  product,
  saleTag,
}: {
  product: Pick<ProductDetail, 'images' | 'name' | 'slug'>;
  saleTag: string | null;
}) {
  const images =
    product.images.length > 0
      ? product.images
      : [{ url: fallbackImage(product.slug), altText: product.name, width: 1000, height: 1120 }];
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  return (
    <div className="gal">
      <div className="thumbs" role="group" aria-label="Product photos">
        {images.map((img, i) => (
          <button
            key={img.url}
            type="button"
            aria-pressed={i === active}
            aria-label={`Photo ${String(i + 1)} of ${String(images.length)}`}
            className={cn(i === active && 'is-on')}
            onClick={() => {
              setActive(i);
            }}
          >
            <Image
              src={img.url}
              alt=""
              width={img.width}
              height={img.height}
              sizes="96px"
              unoptimized={skipOptimiser(img.url)}
            />
          </button>
        ))}
      </div>
      <div
        ref={mainRef}
        className={cn('main-img', zoom && 'zoom')}
        onMouseEnter={() => {
          setZoom(true);
        }}
        onMouseLeave={() => {
          setZoom(false);
        }}
        onMouseMove={(e) => {
          const el = mainRef.current;
          if (!el) return;
          const r = el.getBoundingClientRect();
          el.style.setProperty('--zx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
          el.style.setProperty('--zy', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
        }}
      >
        {saleTag ? <span className="tagl">{saleTag}</span> : null}
        {images.map((img, i) => (
          <Image
            key={img.url}
            src={img.url}
            alt={i === active ? img.altText : ''}
            aria-hidden={i === active ? undefined : true}
            width={img.width}
            height={img.height}
            sizes="(max-width: 1100px) 100vw, 50vw"
            priority={i === 0}
            unoptimized={skipOptimiser(img.url)}
            className={cn(i === active && 'is-on')}
          />
        ))}
      </div>
    </div>
  );
}
