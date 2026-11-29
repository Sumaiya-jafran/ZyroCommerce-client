'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Input } from '@/components/ui/input';

export function SearchBox({ className }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim().slice(0, 100);
        router.push(term ? `/shop?q=${encodeURIComponent(term)}` : '/shop');
      }}
    >
      <label htmlFor="site-search" className="sr-only">
        Search jerseys
      </label>
      <Input
        id="site-search"
        type="search"
        placeholder="Search teams, leagues…"
        maxLength={100}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
        }}
        className="h-9"
      />
    </form>
  );
}
