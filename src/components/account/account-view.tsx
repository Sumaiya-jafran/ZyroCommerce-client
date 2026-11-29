'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { describeDevice } from '@/lib/auth/device';
import { GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

interface Device {
  id: string;
  signedInAt: string;
  lastUsedAt: string;
  userAgent: string | null;
  current: boolean;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function AccountView() {
  const router = useRouter();
  const session = useCustomerSession();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [devicesVersion, setDevicesVersion] = useState(0);
  const loadDevices = () => {
    setDevicesVersion((v) => v + 1);
  };

  useEffect(() => {
    if (session.status === 'signedOut') router.replace('/login?returnTo=/account');
    if (session.status !== 'signedIn') return;
    let cancelled = false;
    void browserApi.GET('/account/sessions').then(({ data }) => {
      if (cancelled) return;
      if (data) setDevices(data.sessions);
      else setError(GENERIC_ERROR);
    });
    return () => {
      cancelled = true;
    };
  }, [session.status, router, devicesVersion]);

  async function signOutDevice(device: Device) {
    setError(null);
    const { error: apiError } = await browserApi.DELETE('/account/sessions/{id}', {
      params: { path: { id: device.id } },
    });
    if (apiError) setError(GENERIC_ERROR);
    else if (device.current) {
      router.replace('/login');
      session.reload();
    } else loadDevices();
  }

  async function signOutOthers() {
    setError(null);
    const { error: apiError } = await browserApi.POST('/account/sessions/revoke-others');
    if (apiError) setError(GENERIC_ERROR);
    else loadDevices();
  }

  async function signOut() {
    await browserApi.POST('/auth/logout');
    router.replace('/');
    session.reload();
  }

  if (session.status === 'loading' || session.status === 'signedOut') {
    return <p className="text-muted-foreground text-sm">Loading your account…</p>;
  }
  if (session.status === 'error') return <FormMessage tone="error">{GENERIC_ERROR}</FormMessage>;

  const others = devices?.filter((d) => !d.current).length ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="profile-heading" className="flex flex-col gap-1">
        <h2 id="profile-heading" className="text-lg font-semibold">
          {session.user.name}
        </h2>
        {session.user.email ? (
          <p className="text-muted-foreground text-sm">{session.user.email}</p>
        ) : null}
        <p className="text-muted-foreground mt-2 text-sm">
          Order history and saved addresses arrive with checkout.
        </p>
      </section>

      <section aria-labelledby="devices-heading" className="flex flex-col gap-3">
        <h2 id="devices-heading" className="text-lg font-semibold">
          Signed-in devices
        </h2>
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        {devices === null ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {devices.map((device) => (
              <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    {describeDevice(device.userAgent)}
                    {device.current ? (
                      <span className="text-muted-foreground font-normal"> (this device)</span>
                    ) : null}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Signed in {dateFormat.format(new Date(device.signedInAt))} · last active{' '}
                    {dateFormat.format(new Date(device.lastUsedAt))}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void signOutDevice(device)}>
                  Sign out
                </Button>
              </li>
            ))}
          </ul>
        )}
        {others > 0 ? (
          <Button variant="outline" className="self-start" onClick={() => void signOutOthers()}>
            Sign out all other devices
          </Button>
        ) : null}
      </section>

      <Button variant="secondary" className="self-start" onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
