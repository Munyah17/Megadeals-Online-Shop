export const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

export class VendorError extends Error {
  constructor(vendorId, reason, status = null) {
    super(reason);
    this.vendorId = vendorId;
    this.status = status; // e.g. 'blocked', 'http_403', 'network'
  }
}

export async function fetchJson(url, { timeoutMs = 9000, ...init } = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': UA, Accept: 'application/json,*/*', ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.httpStatus = res.status;
    throw err;
  }
  return res.json();
}

export async function fetchText(url, { timeoutMs = 9000, ...init } = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': UA, Accept: 'text/html,*/*', ...init?.headers },
    ...init,
  });
  return { status: res.status, ok: res.ok, body: await res.text() };
}

export function looksLikeBotChallenge(body) {
  return /perimeterx|px-captcha|_pxAppId|Access to this page has been denied|blocked - redirecting|cf-chl|just a moment|verify you are/i.test(
    body
  );
}
