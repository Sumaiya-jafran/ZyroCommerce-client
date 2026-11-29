/**
 * Error tracking with Sentry (Q-34, A-92), shared by the browser and the Next.js server. Off
 * unless NEXT_PUBLIC_SENTRY_DSN is set at build time; the SDK is then loaded on demand, so shops
 * without Sentry ship none of it. Nothing that identifies a shopper is sent: the SDK's data
 * collection is switched off and every event is scrubbed before it leaves.
 */
import type { ErrorEvent } from '@sentry/nextjs';

export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Bangladeshi mobiles: 01XXXXXXXXX, 8801…, +8801…, with optional spaces or dashes.
const BD_PHONE = /(?:\+?88[\s-]?)?01[3-9](?:[\s-]?\d){8}/g;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi;
// Order links and other long random ids in paths.
const TOKEN = /[A-Za-z0-9_-]{20,}/g;

export function scrubText(text: string): string {
  return text
    .replace(BEARER, 'Bearer [REDACTED]')
    .replace(EMAIL, '[REDACTED]')
    .replace(BD_PHONE, '[REDACTED]');
}

function scrubUrl(url: string): string {
  return scrubText(url.split(/[?#]/)[0] ?? '').replace(TOKEN, ':token');
}

/** Removes customer details, cookies, query strings and form data from an event. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.breadcrumbs;
  delete event.extra;
  if (event.request) {
    const { method, url } = event.request;
    event.request = { ...(method ? { method } : {}), ...(url ? { url: scrubUrl(url) } : {}) };
  }
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
    for (const frame of exception.stacktrace?.frames ?? []) delete frame.vars;
  }
  return event;
}

/** The same settings everywhere: errors only, no tracing, replays or personal data. */
export function sentryOptions() {
  return {
    dsn: SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    beforeSend: scrubEvent,
  };
}

/** Reports an error caught by an error page. A no-op while Sentry is off. */
export function reportError(error: unknown): void {
  if (!SENTRY_DSN) return;
  void import('@sentry/nextjs').then((Sentry) => Sentry.captureException(error));
}
