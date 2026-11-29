/** Accepts only a path on this site, so a crafted link cannot send the shopper elsewhere. */
export function safeReturnTo(value: string | null | undefined, fallback = '/account'): string {
  if (!value || value.length > 512 || !value.startsWith('/') || value.startsWith('//'))
    return fallback;
  if (value.includes('\\')) return fallback;
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return fallback;
  }
  return value;
}
