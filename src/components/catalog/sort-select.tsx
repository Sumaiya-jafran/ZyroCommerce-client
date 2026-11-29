'use client';

import { useRouter, useSearchParams } from 'next/navigation';

import { shopHref } from '@/lib/catalog/query';
import { SORT_OPTIONS } from '@/lib/catalog/types';

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const hasQuery = params.has('q');
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort</span>
      <select
        className="border-input h-10 rounded-md border bg-transparent px-2 text-sm"
        value={value}
        onChange={(e) => {
          router.push(shopHref(Object.fromEntries(params), { sort: e.target.value }));
        }}
      >
        {SORT_OPTIONS.filter((o) => o.value !== 'relevance' || hasQuery).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
