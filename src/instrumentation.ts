// Server-side error tracking for the Next.js app (Q-34, A-92). Off without a Sentry DSN.
import type { Instrumentation } from 'next';

import { SENTRY_DSN, sentryOptions } from '@/lib/error-tracking';

export async function register(): Promise<void> {
  if (!SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.init(sentryOptions());
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
