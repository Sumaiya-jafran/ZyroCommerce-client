// Browser error tracking (Q-34, A-92). Loaded only when a Sentry DSN is configured.
import { SENTRY_DSN, sentryOptions } from '@/lib/error-tracking';

if (SENTRY_DSN) {
  void import('@sentry/nextjs').then((Sentry) => {
    Sentry.init(sentryOptions());
  });
}
