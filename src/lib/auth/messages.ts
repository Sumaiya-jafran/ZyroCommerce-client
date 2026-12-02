/** Plain-language text for the error codes the API and the Google redirect return. */
const MESSAGES: Record<string, string> = {
  google_unavailable:
    'Google sign-in is not available right now. Use your email and password instead.',
  google_failed: 'Google sign-in did not complete. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_email_unverified:
    'Your Google account email is not verified. Use your email and password instead.',
  account_unavailable: 'This account cannot sign in here.',
  RATE_LIMITED: 'Too many attempts. Please wait a few minutes and try again.',
  RESET_LINK_INVALID: 'This reset link is invalid or has expired. Ask for a new one.',
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  WRONG_PASSWORD: 'Your current password is incorrect.',
  TWO_FACTOR_CODE_INVALID: 'That code is not right. Type the newest code from your app.',
  TWO_FACTOR_CHALLENGE_INVALID: 'This sign-in has expired. Enter your email and password again.',
  VALIDATION_FAILED: 'Please check the form and try again.',
};

export const GENERIC_ERROR = 'Something went wrong. Please try again.';

export function messageFor(code: string | null | undefined): string | null {
  if (!code) return null;
  return MESSAGES[code] ?? GENERIC_ERROR;
}

/** Reads the error code from an openapi-fetch error body. */
export function codeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const inner = (error as { error?: { code?: unknown } }).error;
  return typeof inner?.code === 'string' ? inner.code : undefined;
}

/**
 * The API's own message for a 4xx error. The API only puts shopper-safe text in `message`
 * (server errors become a generic 500), so it can be shown as is.
 */
export function apiMessage(error: unknown): string {
  if (typeof error !== 'object' || error === null) return GENERIC_ERROR;
  const inner = (error as { error?: { code?: unknown; message?: unknown } }).error;
  if (inner?.code === 'RATE_LIMITED') return MESSAGES.RATE_LIMITED ?? GENERIC_ERROR;
  if (inner?.code === 'VALIDATION_FAILED') return MESSAGES.VALIDATION_FAILED ?? GENERIC_ERROR;
  if (inner?.code === 'INTERNAL') return GENERIC_ERROR;
  return typeof inner?.message === 'string' && inner.message.length < 300
    ? inner.message
    : GENERIC_ERROR;
}
