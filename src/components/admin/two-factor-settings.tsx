'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import type { paths } from '@/lib/api/schema';
import { apiMessage } from '@/lib/auth/messages';

import { useAdmin } from './admin-shell';
import { TextField } from './field';

type Status =
  paths['/admin/auth/two-factor']['get']['responses'][200]['content']['application/json'];
type Message = { tone: 'error' | 'success'; text: string } | null;

const dateText = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'Asia/Dhaka',
});

/** "ABCDEFGH..." in groups of four, easier to type into an app by hand. */
export function groupSecret(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Two-step sign-in for the signed-in account (R2-7, FR-R2-26 to 28, A-110): set-up with a QR
 * code, backup codes shown once, new backup codes, and switching it off where allowed.
 */
export function TwoFactorSettings() {
  const { reload: reloadMe } = useAdmin();
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [version, setVersion] = useState(0);
  const load = () => {
    setVersion((v) => v + 1);
  };

  useEffect(() => {
    let cancelled = false;
    void browserApi
      .GET('/admin/auth/two-factor')
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setStatus(data);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (failed) return <FormMessage tone="error">{apiMessage(null)}</FormMessage>;
  if (!status) return <p className="text-muted-foreground text-sm">Loading…</p>;

  if (codes) {
    return (
      <BackupCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          load();
          // The admin header still holds the old sign-in state; refreshing it shows the menu.
          reloadMe();
        }}
        doneLabel="I have saved them"
      />
    );
  }

  if (!status.enabled) {
    return (
      <div className="flex flex-col gap-4">
        {status.required ? (
          <FormMessage tone="error">
            The admin account must use two-step sign-in. Set it up now to continue to the admin.
          </FormMessage>
        ) : (
          <p className="text-sm">
            Two-step sign-in is <strong>off</strong> for your account. It is optional for staff and
            recommended.
          </p>
        )}
        <Setup onEnabled={setCodes} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-background flex flex-col gap-1 rounded-lg border p-4 text-sm">
        <p>
          Two-step sign-in is <strong>on</strong>
          {status.enabledAt ? ` since ${dateText.format(new Date(status.enabledAt))}` : ''}.
        </p>
        <p className="text-muted-foreground">
          {status.recoveryCodesLeft} of 10 backup codes left.
          {status.recoveryCodesLeft <= 3 ? ' Make new ones before they run out.' : ''}
        </p>
      </section>
      <CodeAction
        id="new-codes"
        title="New backup codes"
        text="Makes ten new backup codes. The old ones stop working. Type a code from your app to confirm."
        button="Make new backup codes"
        allowBackup={false}
        run={async (code) => {
          const { data, error } = await browserApi.POST('/admin/auth/two-factor/recovery-codes', {
            body: { code },
          });
          if (!data) return apiMessage(error);
          setCodes(data.recoveryCodes);
          return null;
        }}
      />
      {status.required ? (
        <p className="text-muted-foreground text-sm">
          Two-step sign-in cannot be switched off for the admin account. If you lose your phone, use
          a backup code, or ask your developer to run the reset command on the server.
        </p>
      ) : (
        <CodeAction
          id="turn-off"
          title="Switch off"
          text="Your account will only need the password again. Type a code from your app or a backup code to confirm."
          button="Switch off two-step sign-in"
          destructive
          allowBackup
          run={async (code) => {
            const { error } = await browserApi.POST('/admin/auth/two-factor/disable', {
              body: { code },
            });
            if (error) return apiMessage(error);
            load();
            reloadMe();
            return null;
          }}
        />
      )}
    </div>
  );
}

function Setup({ onEnabled }: { onEnabled: (codes: string[]) => void }) {
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function start() {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/auth/two-factor/setup');
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      const qr = await QRCode.toDataURL(data.otpauthUrl, { margin: 1, width: 220 });
      setSetup({ secret: data.secret, qr });
      setCode('');
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/auth/two-factor/enable', {
        body: { code: code.trim() },
      });
      if (data) onEnabled(data.recoveryCodes);
      else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  if (!setup) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground text-sm">
          You need an authenticator app on your phone, for example Google Authenticator, Microsoft
          Authenticator or 1Password.
        </p>
        {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
        <div>
          <Button onClick={() => void start()} disabled={busy}>
            {busy ? 'Starting…' : 'Set up two-step sign-in'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void confirm(e)}
      className="bg-background flex flex-col gap-4 rounded-lg border p-4"
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-sm">
        <li>
          In your authenticator app, add an account and scan this QR code.
          {/* A data URL made in the browser; next/image adds nothing here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qr}
            alt="QR code for your authenticator app"
            width={220}
            height={220}
            className="mt-2 rounded border bg-white p-1"
          />
          <span className="text-muted-foreground mt-2 block">
            Cannot scan it? Type this key instead:{' '}
            <code className="bg-muted text-foreground rounded px-1 font-mono text-xs break-all">
              {groupSecret(setup.secret)}
            </code>
          </span>
        </li>
        <li>Type the 6-digit code the app shows for ZyroCommerce.</li>
      </ol>
      <TextField
        id="setup-code"
        label="Code from the app"
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={6}
        value={code}
        onChange={(e) => {
          setCode(e.target.value.replace(/\D/g, ''));
        }}
      />
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || code.length !== 6}>
          {busy ? 'Checking…' : 'Turn on'}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void start()}>
          New QR code
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Your other devices will be signed out when two-step sign-in is turned on.
      </p>
    </form>
  );
}

export function BackupCodes({
  codes,
  onDone,
  doneLabel,
}: {
  codes: string[];
  onDone: () => void;
  doneLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = `ZyroCommerce admin backup codes. Each works once.\n\n${codes.join('\n')}\n`;

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zyrocommerce-backup-codes.txt';
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  return (
    <section className="bg-background flex flex-col gap-4 rounded-lg border p-4">
      <FormMessage tone="success">Two-step sign-in is on.</FormMessage>
      <div className="text-sm">
        <h2 className="font-medium">Save your backup codes</h2>
        <p className="text-muted-foreground">
          If you lose your phone, each code lets you sign in once. They are shown only now. Keep
          them somewhere safe, away from your password.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm" aria-label="Backup codes">
        {codes.map((c) => (
          <li key={c} className="bg-muted rounded px-2 py-1 text-center">
            {c}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={download}>
          Download
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void navigator.clipboard
              .writeText(text)
              .then(() => {
                setCopied(true);
              })
              .catch(() => undefined);
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button type="button" onClick={onDone}>
          {doneLabel}
        </Button>
      </div>
    </section>
  );
}

function CodeAction({
  id,
  title,
  text,
  button,
  destructive = false,
  allowBackup,
  run,
}: {
  id: string;
  title: string;
  text: string;
  button: string;
  destructive?: boolean;
  allowBackup: boolean;
  /** Returns an error message, or null when it worked. */
  run: (code: string) => Promise<string | null>;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await run(code.trim());
      if (result) setError(result);
      else setCode('');
    } catch {
      setError(apiMessage(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 border-t pt-4">
      <div className="text-sm">
        <h2 className="font-medium">{title}</h2>
        <p className="text-muted-foreground">{text}</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <TextField
          id={id}
          label={allowBackup ? 'App code or backup code' : 'Code from the app'}
          autoComplete="one-time-code"
          maxLength={20}
          className="w-56"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
          }}
        />
        <Button
          type="submit"
          variant={destructive ? 'destructive' : 'outline'}
          disabled={busy || code.trim().length < 6}
        >
          {busy ? 'Checking…' : button}
        </Button>
      </div>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
    </form>
  );
}
