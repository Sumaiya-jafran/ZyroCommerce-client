import { TOKEN_PATTERN } from '@/lib/auth/fragment';

/**
 * The secret tracking link of the order just placed, kept for this browser tab only, so reloading
 * the confirmation or tracking page still shows the order. Never put in a URL query or cookie.
 */
const TAB_KEY = 'zc_order_link';

export function readOrderLink(): string | null {
  try {
    const value = window.sessionStorage.getItem(TAB_KEY);
    return value && TOKEN_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function rememberOrderLink(token: string): void {
  try {
    window.sessionStorage.setItem(TAB_KEY, token);
  } catch {
    // Private mode or storage blocked: the order still shows now, just not after a reload.
  }
}
