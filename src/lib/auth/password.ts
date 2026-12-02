/**
 * Customer password rules, the same as the API (decisions.md A-111): 8 to 128 characters.
 * Admin and staff passwords keep their own, longer minimum (A-09).
 */
export const CUSTOMER_PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The error to show under a new password field, or null when it is acceptable. */
export function newPasswordProblem(password: string): string | null {
  if (password.length < CUSTOMER_PASSWORD_MIN)
    return `Use at least ${String(CUSTOMER_PASSWORD_MIN)} characters.`;
  if (password.length > PASSWORD_MAX) return `Use at most ${String(PASSWORD_MAX)} characters.`;
  return null;
}
