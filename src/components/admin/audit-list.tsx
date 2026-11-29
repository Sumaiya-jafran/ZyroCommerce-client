'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { dhakaDateTime } from '@/lib/admin/orders';
import { actionText, AUDIT_AREAS, type AuditEntry, type AuditPage } from '@/lib/admin/staff';
import { browserApi } from '@/lib/api/browser';
import { apiMessage } from '@/lib/auth/messages';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';

const ACTOR_TEXT: Record<AuditEntry['actorType'], string> = {
  STAFF: 'Staff',
  CUSTOMER: 'Customer',
  SYSTEM: 'System',
  COURIER: 'Courier',
  GATEWAY: 'Payment gateway',
};

function Change({ entry }: { entry: AuditEntry }) {
  if (entry.before === null && entry.after === null) return null;
  return (
    <details className="mt-1">
      <summary className="text-muted-foreground cursor-pointer text-xs">Details</summary>
      <pre className="bg-muted mt-1 overflow-x-auto rounded p-2 text-xs whitespace-pre-wrap">
        {entry.before !== null && entry.before !== undefined
          ? `Before: ${JSON.stringify(entry.before, null, 1)}\n`
          : ''}
        {entry.after !== null && entry.after !== undefined
          ? `After: ${JSON.stringify(entry.after, null, 1)}`
          : ''}
      </pre>
    </details>
  );
}

/** The audit log (FR-18), filtered through the URL so a view can be shared. */
export function AuditList() {
  const { can } = useAdmin();
  const allowed = can('STAFF_MANAGE');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = {
    action: params.get('action') ?? '',
    actorId: params.get('actorId') ?? '',
    entityId: params.get('entityId') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    page: Math.max(1, Number(params.get('page') ?? '1') || 1),
  };
  const [draft, setDraft] = useState(filters);
  const [data, setData] = useState<AuditPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = params.toString();

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const q = new URLSearchParams(key);
    const query = {
      page: Math.max(1, Number(q.get('page') ?? '1') || 1),
      ...(q.get('action') ? { action: q.get('action') ?? '' } : {}),
      ...(q.get('actorId') ? { actorId: q.get('actorId') ?? '' } : {}),
      ...(q.get('entityId') ? { entityId: q.get('entityId') ?? '' } : {}),
      ...(q.get('from') ? { from: q.get('from') ?? '' } : {}),
      ...(q.get('to') ? { to: q.get('to') ?? '' } : {}),
    };
    void browserApi
      .GET('/admin/audit', { params: { query } })
      .then(({ data: page, error: err }) => {
        if (cancelled) return;
        if (page) {
          setData(page);
          setError(null);
        } else setError(apiMessage(err));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, key]);

  if (!allowed) return <NoPermission what="see the audit log" />;

  function go(next: Partial<typeof filters>) {
    const merged = { ...filters, ...next };
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (k === 'page' ? v !== 1 : v !== '') q.set(k, String(v));
    }
    const s = q.toString();
    router.push(s ? `${pathname}?${s}` : pathname);
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go({ ...draft, page: 1 });
        }}
        className="grid items-end gap-3 sm:grid-cols-5"
      >
        <SelectField
          id="audit-area"
          label="Area"
          value={draft.action}
          onChange={(e) => setDraft({ ...draft, action: e.target.value })}
          options={AUDIT_AREAS}
          empty="Everything"
        />
        <TextField
          id="audit-record"
          label="Record id"
          value={draft.entityId}
          onChange={(e) => setDraft({ ...draft, entityId: e.target.value.trim() })}
        />
        <TextField
          id="audit-from"
          label="From"
          type="date"
          value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })}
        />
        <TextField
          id="audit-to"
          label="To"
          type="date"
          value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })}
        />
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      {filters.actorId ? (
        <p className="text-sm">
          Showing one person’s changes.{' '}
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => {
              setDraft({ ...draft, actorId: '' });
              go({ actorId: '', page: 1 });
            }}
          >
            Show everyone
          </button>
        </p>
      ) : null}

      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!data ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing matches.</p>
      ) : (
        <ol className="bg-background divide-y rounded-lg border">
          {data.items.map((entry) => (
            <li key={entry.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-medium">{actionText(entry.action)}</span>
                <span className="text-muted-foreground">
                  {entry.actorName ?? ACTOR_TEXT[entry.actorType]}
                </span>
                <time className="text-muted-foreground ml-auto text-xs" dateTime={entry.at}>
                  {dhakaDateTime.format(new Date(entry.at))}
                </time>
              </div>
              <p className="text-muted-foreground text-xs">
                {entry.entity} <span className="font-mono break-all">{entry.entityId}</span>
              </p>
              <Change entry={entry} />
            </li>
          ))}
        </ol>
      )}
      {data && pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page <= 1}
            onClick={() => go({ page: filters.page - 1 })}
          >
            Newer
          </Button>
          <span>
            Page {filters.page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={filters.page >= pages}
            onClick={() => go({ page: filters.page + 1 })}
          >
            Older
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
