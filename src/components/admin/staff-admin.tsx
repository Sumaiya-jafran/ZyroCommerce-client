'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { dhakaDateTime } from '@/lib/admin/orders';
import {
  actionText,
  buildNewStaffBody,
  PERMISSION_ORDER,
  PERMISSION_TEXT,
  PRESET_TEXT,
  togglePermission,
  type Permission,
  type Preset,
  type StaffActivity,
  type StaffList,
  type StaffMember,
} from '@/lib/admin/staff';
import { browserApi } from '@/lib/api/browser';
import { apiMessage } from '@/lib/auth/messages';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';

type Message = { tone: 'error' | 'success'; text: string } | null;

const PRESET_OPTIONS = (Object.keys(PRESET_TEXT) as Preset[]).map((p) => ({
  value: p,
  label: PRESET_TEXT[p],
}));

function roleText(s: StaffMember): string {
  if (s.role === 'ADMIN') return 'Admin';
  return s.preset ? PRESET_TEXT[s.preset] : 'Staff';
}

/** Staff accounts: list and invite (FR-16). */
export function StaffListAdmin() {
  const { can } = useAdmin();
  const allowed = can('STAFF_MANAGE');
  const [list, setList] = useState<StaffList | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [form, setForm] = useState({ name: '', email: '', preset: 'ORDER_STAFF' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data, error } = await browserApi.GET('/admin/staff');
      if (data) setList(data);
      else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/staff')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (data) setList(data);
        else setMessage({ tone: 'error', text: apiMessage(error) });
      })
      .catch(() => {
        if (!cancelled) setMessage({ tone: 'error', text: apiMessage(null) });
      });
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  if (!allowed) return <NoPermission what="manage staff" />;

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    const built = buildNewStaffBody(form);
    if ('error' in built) {
      setMessage({ tone: 'error', text: built.error });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/staff', { body: built.body });
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      setForm({ name: '', email: '', preset: form.preset });
      setMessage({
        tone: 'success',
        text: `Account created. ${data.name} has been emailed a link to choose a password.`,
      });
      await load();
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      {list ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/staff/${s.id}`}
                className="hover:bg-muted/50 flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3"
              >
                <span className="font-medium">{s.name}</span>
                <span className="text-muted-foreground text-sm">{roleText(s)}</span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
                  {s.email}
                </span>
                {!s.isActive ? (
                  <span className="rounded bg-red-100 px-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
                    Switched off
                  </span>
                ) : !s.passwordSet ? (
                  <span className="rounded bg-amber-100 px-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Invited
                  </span>
                ) : s.twoFactorEnabled ? (
                  <span className="rounded bg-emerald-50 px-2 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    Two-step on
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">Loading…</p>
      )}

      <form
        onSubmit={(e) => void invite(e)}
        aria-labelledby="invite-heading"
        className="bg-background flex flex-col gap-3 rounded-lg border p-4"
      >
        <h2 id="invite-heading" className="font-semibold">
          Add a staff member
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            id="staff-name"
            label="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            maxLength={120}
            required
          />
          <TextField
            id="staff-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <SelectField
            id="staff-preset"
            label="Role"
            value={form.preset}
            onChange={(e) => setForm({ ...form, preset: e.target.value })}
            options={PRESET_OPTIONS}
          />
        </div>
        <p className="text-muted-foreground text-xs">
          The role fills in the permissions; you can change each one afterwards. They get an email
          with a link to choose a password (it works for 72 hours).
        </p>
        <div>
          <Button type="submit" disabled={busy}>
            Create and send invitation
          </Button>
        </div>
      </form>
    </div>
  );
}

/** One account: permissions, switch off or on, invitation and activity history. */
export function StaffDetailAdmin({ id }: { id: string }) {
  const { can, me } = useAdmin();
  const allowed = can('STAFF_MANAGE');
  const [staff, setStaff] = useState<StaffMember | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draft, setDraft] = useState<Permission[]>([]);
  const [activity, setActivity] = useState<StaffActivity | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void Promise.all([
      browserApi.GET('/admin/staff/{id}', { params: { path: { id } } }),
      browserApi.GET('/admin/staff/{id}/activity', {
        params: { path: { id }, query: { page: 1 } },
      }),
    ])
      .then(([one, log]) => {
        if (cancelled) return;
        if (one.data) {
          setStaff(one.data);
          setDraft(one.data.permissions);
        } else setMessage({ tone: 'error', text: apiMessage(one.error) });
        if (log.data) setActivity(log.data);
      })
      .catch(() => {
        if (!cancelled) setMessage({ tone: 'error', text: apiMessage(null) });
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, id]);

  if (!allowed) return <NoPermission what="manage staff" />;
  if (!staff) {
    return message ? (
      <FormMessage tone={message.tone}>{message.text}</FormMessage>
    ) : (
      <p className="text-muted-foreground text-sm">Loading…</p>
    );
  }

  async function act(
    call: () => Promise<{ data?: StaffMember | { ok: true }; error?: unknown }>,
    done: string,
  ) {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await call();
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      if ('id' in data) {
        setStaff(data);
        setDraft(data.permissions);
      }
      setMessage({ tone: 'success', text: done });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  const changed = draft.join() !== staff.permissions.join();
  const isAdmin = staff.role === 'ADMIN';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold">{staff.name}</h2>
        <p className="text-muted-foreground text-sm">
          {roleText(staff)} · {staff.email}
          {staff.lastSignInAt
            ? ` · last signed in ${dhakaDateTime.format(new Date(staff.lastSignInAt))}`
            : ''}
        </p>
      </div>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <section
        aria-labelledby="perms-heading"
        className="bg-background flex flex-col gap-3 rounded-lg border p-4"
      >
        <h3 id="perms-heading" className="font-semibold">
          Permissions
        </h3>
        {isAdmin ? (
          <p className="text-muted-foreground text-sm">The admin account has every permission.</p>
        ) : (
          <>
            <ul className="grid gap-2 sm:grid-cols-2">
              {PERMISSION_ORDER.map((p) => (
                <li key={p}>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={draft.includes(p)}
                      onChange={(e) => setDraft(togglePermission(draft, p, e.target.checked))}
                    />
                    {PERMISSION_TEXT[p]}
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button
                disabled={busy || !changed}
                onClick={() =>
                  void act(
                    () =>
                      browserApi.PATCH('/admin/staff/{id}', {
                        params: { path: { id } },
                        body: { permissions: draft },
                      }),
                    'Permissions saved. They apply from their next click.',
                  )
                }
              >
                Save permissions
              </Button>
              {changed ? (
                <Button variant="ghost" onClick={() => setDraft(staff.permissions)}>
                  Undo changes
                </Button>
              ) : null}
            </div>
          </>
        )}
      </section>

      <section
        aria-labelledby="account-heading"
        className="bg-background flex flex-wrap items-center gap-3 rounded-lg border p-4"
      >
        <h3 id="account-heading" className="w-full font-semibold">
          Account
        </h3>
        {staff.isActive ? (
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() =>
              void act(
                () =>
                  browserApi.POST('/admin/staff/{id}/active', {
                    params: { path: { id } },
                    body: { active: false },
                  }),
                'Account switched off and signed out everywhere.',
              )
            }
          >
            Switch account off
          </Button>
        ) : (
          <Button
            disabled={busy}
            onClick={() =>
              void act(
                () =>
                  browserApi.POST('/admin/staff/{id}/active', {
                    params: { path: { id } },
                    body: { active: true },
                  }),
                'Account switched back on.',
              )
            }
          >
            Switch account on
          </Button>
        )}
        {!isAdmin && staff.isActive && !staff.passwordSet ? (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              void act(
                () => browserApi.POST('/admin/staff/{id}/invite', { params: { path: { id } } }),
                'A new invitation has been emailed. Older links no longer work.',
              )
            }
          >
            Send invitation again
          </Button>
        ) : null}
        <div className="flex w-full flex-wrap items-center gap-3 border-t pt-3 text-sm">
          <span>
            Two-step sign-in: <strong>{staff.twoFactorEnabled ? 'on' : 'off'}</strong>
          </span>
          {staff.twoFactorEnabled && staff.email !== me.user.email ? (
            confirmReset ? (
              <>
                <span className="text-muted-foreground">
                  Reset it? {staff.name} is signed out and sets it up again at the next sign-in.
                </span>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => {
                    setConfirmReset(false);
                    void act(
                      () =>
                        browserApi.POST('/admin/staff/{id}/two-factor/reset', {
                          params: { path: { id } },
                        }),
                      'Two-step sign-in reset. They have been signed out everywhere.',
                    );
                  }}
                >
                  Yes, reset
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setConfirmReset(false);
                  }}
                >
                  Keep it
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setConfirmReset(true);
                }}
              >
                Reset after a lost phone
              </Button>
            )
          ) : null}
        </div>
      </section>

      <section aria-labelledby="activity-heading" className="bg-background rounded-lg border p-4">
        <h3 id="activity-heading" className="mb-2 font-semibold">
          Activity
        </h3>
        {activity && activity.items.length > 0 ? (
          <ol className="divide-y text-sm">
            {activity.items.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-x-3 py-2">
                <span>{actionText(a.action)}</span>
                <time className="text-muted-foreground" dateTime={a.createdAt}>
                  {dhakaDateTime.format(new Date(a.createdAt))}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground text-sm">Nothing yet.</p>
        )}
        {activity && activity.total > activity.items.length ? (
          <Link
            href={`/admin/audit?actorId=${id}`}
            className="mt-2 inline-block text-sm underline underline-offset-4"
          >
            See all {activity.total} in the audit log
          </Link>
        ) : null}
      </section>
    </div>
  );
}
