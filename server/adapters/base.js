import { execFile } from 'node:child_process';

export const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

export class VendorError extends Error {
  constructor(vendorId, reason, status = null) {
    super(reason);
    this.vendorId = vendorId;
    this.status = status; // e.g. 'blocked', 'http_403', 'network'
  }
}

// Per-host request spacing — retailer CDNs rate-limit by client fingerprint,
// and page-load bursts (tiles + collections) were earning us 429s.
const MIN_GAP_MS = 250;
const gates = new Map();

function gate(url) {
  const host = new URL(url).host;
  const tail = gates.get(host) ?? Promise.resolve();
  const slot = tail.then(() => new Promise((r) => setTimeout(r, MIN_GAP_MS)));
  gates.set(host, slot.catch(() => {}));
  return slot;
}

export async function fetchJson(url, { timeoutMs = 9000, ...init } = {}) {
  await gate(url);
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
  await gate(url);
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': UA, Accept: 'text/html,*/*', ...init?.headers },
    ...init,
  });
  return { status: res.status, ok: res.ok, body: await res.text() };
}

function curlJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(
      'curl',
      ['-sS', '--compressed', '-A', UA, '-H', 'Accept: application/json,*/*',
        '--max-time', String(Math.ceil(timeoutMs / 1000)), '-w', '\n%{http_code}', url],
      { maxBuffer: 64 * 1024 * 1024, timeout: timeoutMs + 5000 },
      (err, stdout) => {
        if (err) return reject(err);
        const nl = stdout.lastIndexOf('\n');
        const status = Number(stdout.slice(nl + 1).trim());
        if (!status) return reject(new Error('curl: empty response'));
        if (status >= 400) {
          const e = new Error(`HTTP ${status}`);
          e.httpStatus = status;
          return reject(e);
        }
        try { resolve(JSON.parse(stdout.slice(0, nl))); } catch (e) { reject(e); }
      }
    );
  });
}

// Some CDNs fingerprint-block Node's TLS stack (undici 429, node:https 403)
// while real curl passes. First 403/429 on a host flips it to curl for the
// life of the process.
const curlOnly = new Set();

export async function fetchJsonResilient(url, opts = {}) {
  const host = new URL(url).host;
  if (curlOnly.has(host)) {
    await gate(url);
    return curlJson(url, opts.timeoutMs ?? 15000);
  }
  try {
    return await fetchJson(url, opts);
  } catch (e) {
    if (e.httpStatus !== 403 && e.httpStatus !== 429) throw e;
    curlOnly.add(host);
    await gate(url);
    return curlJson(url, opts.timeoutMs ?? 15000);
  }
}

export function looksLikeBotChallenge(body) {
  return /perimeterx|px-captcha|_pxAppId|Access to this page has been denied|blocked - redirecting|cf-chl|just a moment|verify you are/i.test(
    body
  );
}
