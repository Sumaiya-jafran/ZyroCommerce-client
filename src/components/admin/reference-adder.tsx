'use client';

import { useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import type { CatalogReference } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';

import { SelectField, TextField } from './field';

type Kind = 'category' | 'league' | 'team' | 'brand';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'category', label: 'Category' },
  { value: 'league', label: 'League' },
  { value: 'team', label: 'Team' },
  { value: 'brand', label: 'Brand' },
];

/** Adds a category, league, team or brand without leaving the product form. */
export function ReferenceAdder({
  leagueId,
  onAdded,
}: {
  leagueId: string;
  onAdded: (reference: CatalogReference) => void;
}) {
  const [kind, setKind] = useState<Kind>('category');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  async function add() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setMessage({ tone: 'error', text: 'Enter a name (at least 2 characters).' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/catalog/reference/{kind}', {
        params: { path: { kind } },
        body: { name: trimmed, ...(kind === 'team' && leagueId ? { leagueId } : {}) },
      });
      if (data) {
        onAdded(data);
        setName('');
        setMessage({ tone: 'success', text: `Added ${trimmed}. Choose it above.` });
      } else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-md border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        Add a category, league, team or brand
      </summary>
      {/* Not a nested form: this sits inside the product form, so Enter must not submit it. */}
      <div className="mt-3 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
        <SelectField
          id="ref-kind"
          label="Type"
          options={KINDS}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as Kind);
          }}
        />
        <TextField
          id="ref-name"
          label="New name"
          maxLength={80}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void add();
            }
          }}
        />
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void add()}>
          Add
        </Button>
      </div>
      {kind === 'team' ? (
        <p className="text-muted-foreground mt-2 text-xs">
          {leagueId
            ? 'The team is added to the league chosen above.'
            : 'Choose a league first to link the team to it.'}
        </p>
      ) : null}
      {message ? (
        <div className="mt-3">
          <FormMessage tone={message.tone}>{message.text}</FormMessage>
        </div>
      ) : null}
    </details>
  );
}
