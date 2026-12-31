/** Reads the links our sign-in emails bring people back with.
 *
 *  Three shapes, and nothing else counts as one of ours:
 *
 *  · `mapmeet:///login?code=…` — the button in the email. Supabase has
 *    checked the link and hands over a one-time code, which only the
 *    phone that signed up can trade for a session (PKCE).
 *  · `mapmeet:///auth-confirm?token_hash=…&type=email` — the fallback
 *    link, for when the button couldn't open the app.
 *  · `…#error=…&error_code=otp_expired` — an expired, used or broken
 *    link. It sits after the `#`, which expo-linking doesn't read, so
 *    these used to pass unnoticed.
 *
 *  Ready-made tokens (`#access_token=…`) are refused on purpose. Any page
 *  could link to `mapmeet://` with somebody else's tokens in it and sign
 *  a person into an account that isn't theirs. */
export type AuthLink =
  | { kind: 'code'; code: string; recovery: boolean }
  | { kind: 'token'; tokenHash: string }
  | { kind: 'error'; recovery: boolean };

const CODE = /^[A-Za-z0-9_-]{8,128}$/;
const TOKEN_HASH = /^[A-Za-z0-9_-]{16,256}$/;

/** `a=1&b=2` → a plain object. Hand-rolled because a malformed `%` in a
 *  link must not throw in the middle of launching the app. */
function readParams(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of text.split('&')) {
    const at = pair.indexOf('=');
    if (at < 1) continue;
    try {
      out[pair.slice(0, at)] = decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
    } catch {
      // Not decodable, so not something we sent.
    }
  }
  return out;
}

export function parseAuthLink(url: string | null | undefined): AuthLink | null {
  if (!url) return null;
  const [beforeHash = '', hash = ''] = url.split('#', 2);
  const [address = '', query = ''] = beforeHash.split('?', 2);
  // `mapmeet:///login` and `mapmeet://login` are the same place.
  const path = address.replace(/^[a-z][a-z0-9+.-]*:\/*/i, '').replace(/\/+$/, '');

  // Only the screens our emails lead to. An event invitation may carry a
  // `code` of its own one day, and it must not be mistaken for this.
  if (path !== 'login' && path !== 'reset' && path !== 'auth-confirm') return null;

  const recovery = path === 'reset';
  const params = { ...readParams(query), ...readParams(hash) };

  if (params.error || params.error_code) return { kind: 'error', recovery };
  if (path === 'auth-confirm') {
    return TOKEN_HASH.test(params.token_hash ?? '')
      ? { kind: 'token', tokenHash: params.token_hash as string }
      : null;
  }
  return CODE.test(params.code ?? '')
    ? { kind: 'code', code: params.code as string, recovery }
    : null;
}
