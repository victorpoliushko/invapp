// Tokens are appended to this URL, so only the app's own scheme is allowed
// (plus Expo Go's exp:// outside production) — never an arbitrary website.
export function isAppRedirect(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (url.startsWith('invapp://')) return true;
  return process.env.NODE_ENV !== 'production' && url.startsWith('exp://');
}
