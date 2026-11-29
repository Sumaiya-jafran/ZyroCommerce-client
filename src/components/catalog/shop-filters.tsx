'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { shopHref } from '@/lib/catalog/query';
import type { CatalogFilters } from '@/lib/catalog/types';

/**
 * Filter panel. Every change updates the URL, so filtered pages can be shared, bookmarked and
 * opened in a new tab; the server renders the results.
 */
export function ShopFilters({ filters }: { filters: CatalogFilters }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = Object.fromEntries(params);
  const selectedSizes = new Set((params.get('sizes') ?? '').split(',').filter(Boolean));
  const [minPrice, setMinPrice] = useState(params.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') ?? '');

  const go = (changes: Record<string, string | undefined>) => {
    router.push(shopHref(current, changes));
  };
  const league = params.get('league');
  const teams = league ? filters.teams.filter((t) => t.leagueSlug === league) : filters.teams;

  return (
    <div className="flex flex-col gap-6 text-sm">
      <SelectFilter
        label="Category"
        value={params.get('category') ?? ''}
        options={filters.categories.map((c) => ({ value: c.slug, label: c.name }))}
        onChange={(value) => {
          go({ category: value });
        }}
      />
      <SelectFilter
        label="League"
        value={league ?? ''}
        options={filters.leagues.map((l) => ({ value: l.slug, label: l.name }))}
        onChange={(value) => {
          go({ league: value, team: undefined });
        }}
      />
      <SelectFilter
        label="Team"
        value={params.get('team') ?? ''}
        options={teams.map((t) => ({ value: t.slug, label: t.name }))}
        onChange={(value) => {
          go({ team: value });
        }}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">Size</legend>
        <div className="flex flex-wrap gap-2">
          {filters.sizes.map((size) => {
            const checked = selectedSizes.has(size);
            return (
              <label
                key={size}
                className="has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-ring/50 flex h-10 min-w-11 cursor-pointer items-center justify-center rounded-md border px-3 has-[:focus-visible]:ring-[3px]"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => {
                    const next = new Set(selectedSizes);
                    if (checked) next.delete(size);
                    else next.add(size);
                    go({ sizes: [...next].join(',') || undefined });
                  }}
                />
                {size}
              </label>
            );
          })}
        </div>
      </fieldset>

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          go({ minPrice: minPrice || undefined, maxPrice: maxPrice || undefined });
        }}
      >
        <p className="font-medium">Price (৳)</p>
        <div className="flex items-end gap-2">
          <div className="flex flex-1 flex-col gap-1">
            <Label htmlFor="min-price" className="text-muted-foreground text-xs font-normal">
              Min
            </Label>
            <Input
              id="min-price"
              inputMode="numeric"
              pattern="[0-9]*"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value.replace(/\D/g, '').slice(0, 7));
              }}
            />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <Label htmlFor="max-price" className="text-muted-foreground text-xs font-normal">
              Max
            </Label>
            <Input
              id="max-price"
              inputMode="numeric"
              pattern="[0-9]*"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value.replace(/\D/g, '').slice(0, 7));
              }}
            />
          </div>
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </div>
      </form>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4"
          checked={params.get('inStock') === 'true'}
          onChange={(e) => {
            go({ inStock: e.target.checked ? 'true' : undefined });
          }}
        />
        In stock only
      </label>

      <Button
        variant="ghost"
        className="self-start"
        onClick={() => {
          router.push(
            params.get('q') ? `/shop?q=${encodeURIComponent(params.get('q') ?? '')}` : '/shop',
          );
        }}
      >
        Clear filters
      </Button>
    </div>
  );
}

function SelectFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
}) {
  const id = `filter-${label.toLowerCase()}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="border-input h-10 rounded-md border bg-transparent px-2"
        value={value}
        onChange={(e) => {
          onChange(e.target.value || undefined);
        }}
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
