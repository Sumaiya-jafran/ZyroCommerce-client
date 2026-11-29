/**
 * Reads the token from a link's URL fragment (#token=...), then removes the fragment from the
 * address bar and history so the token is not left behind (decisions.md A-34).
 */
export function takeFragmentParams(): URLSearchParams {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  return params;
}

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
