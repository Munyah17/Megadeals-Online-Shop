import { chromium } from 'playwright';
import { appendFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * game.co.za sits behind PerimeterX. Plain HTTP passes for a handful of
 * requests, then 412s for hours. What passes reliably: real headed Chrome
 * with the automation flag hidden, paced like a person. So Game scraping
 * runs inside a persistent browser session: the browser keeps the PX sensor
 * happy, and the scraper calls the store's own OCC JSON API with in-page
 * fetch() — exactly what their SPA does.
 *
 * The browser launches lazily on the first Game request and stays alive for
 * the life of the server. If PerimeterX ever shows a press-and-hold captcha,
 * the run fails with a clear message: an admin opens the window, holds the
 * button once, and scraping resumes.
 */

const PROFILE_DIR = resolve('server/browser/game-profile');
const ORIGIN = 'https://www.game.co.za';
export const GAME_ZONE = 'G205'; // the site's default store zone; prices are national

const MIN_GAP_MS = 3000; // human pacing floor between API calls — velocity is what PX scores
const CHROME_CANDIDATES = [
  process.env.GAME_CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

let state = null; // { ctx, page, lastCall, warming }
let launchQueue = Promise.resolve();
// Headed windows must only ever appear when a human asked for one. Background
// paths (image proxy, auto-scheduler, order-time checks) get GameBlockedError.
let launchOk = false;
export function allowGameLaunch() { launchOk = true; }
/** Explicitly open the Game window — the admin's way in for a PX re-clear. */
export function openGameSession() { launchOk = true; return ensureSession(); }

async function launch() {
  mkdirSync(PROFILE_DIR, { recursive: true });
  const { existsSync } = await import('node:fs');
  const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) throw new Error('Game scraping needs Chrome or Edge installed — none found.');
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
    executablePath,
    headless: false,
    viewport: { width: 1366, height: 768 },
    args: ['--disable-blink-features=AutomationControlled'],
  });
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });
  const page = await ctx.newPage();
  state = { ctx, page, lastCall: 0 };
  ctx.on('close', () => { state = null; launchOk = false; });
  await warm();
  minimize(page).catch(() => {});
  return state;
}

/** Minimize the window — headed is required, but it doesn't have to sit in front of the admin. */
async function minimize(page) {
  try {
    const cdp = await page.context().newCDPSession(page);
    const { windowId } = await cdp.send('Browser.getWindowForTarget');
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
  } catch {}
}

async function warm() {
  const { page } = state;
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.waitForTimeout(6000);
  if (page.url().includes('/blocked')) {
    const captcha = await page.locator('#px-captcha, [id*="captcha"]').count().catch(() => 0);
    throw new Error(
      captcha
        ? 'Game is showing a press-and-hold check. Open the Game browser window, hold the button until it clears, then run the scrape again.'
        : 'Game blocked this browser session. Wait a few minutes and try again — repeated rapid scraping trips their bot protection.'
    );
  }
}

async function ensureSession() {
  // serialize launches and re-warms — never two browser actions at once
  const job = launchQueue.then(async () => {
    if (state) {
      try {
        if (state.page.isClosed()) throw new Error('page closed');
        return state;
      } catch { state = null; }
    }
    if (!launchOk) throw new GameBlockedError('Game browser is closed — launch it from the admin portal when a scrape needs it.');
    try {
      return await launch();
    } catch (e) {
      launchOk = false; // consent is one-shot — a failed warm never loops into popup storms
      throw e;
    }
  });
  launchQueue = job.catch(() => {});
  return job;
}

async function pace() {
  const gap = Date.now() - (state?.lastCall ?? 0);
  if (gap < MIN_GAP_MS) await new Promise((r) => setTimeout(r, MIN_GAP_MS - gap));
}

export class GameBlockedError extends Error {
  constructor(message) {
    super(message);
    this.gameBlocked = true;
    this.status = 'blocked'; // scraper.js isBlock() pauses the lane on this
  }
}

/** One round trip through the page's own fetch. Retries once after a sensor re-warm on 412. */
async function callApi(method, path, body) {
  await ensureSession();
  for (let attempt = 0; attempt < 2; attempt++) {
    await pace();
    const result = await state.page.evaluate(
      async ({ method, path, body }) => {
        try {
          const res = await fetch(path, {
            method,
            headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
            body: body ? JSON.stringify(body) : undefined,
          });
          const text = await res.text();
          return { status: res.status, text: text.slice(0, 2_000_000) };
        } catch (e) {
          return { status: 0, text: String(e?.message || e) };
        }
      },
      { method, path, body }
    );
    state.lastCall = Date.now();

    if (result.status === 200) {
      try { return JSON.parse(result.text); } catch { throw new Error('Game sent an unreadable reply'); }
    }
    const pxBlocked = result.status === 412 || result.text.includes('"redirectUrl"') && result.text.includes('PX');
    if (!pxBlocked) {
      if (result.status === 404 || result.status === 410) {
        const err = new Error('HTTP 404');
        err.httpStatus = 404;
        throw err;
      }
      const err = new Error(`Game API returned HTTP ${result.status}`);
      err.httpStatus = result.status;
      throw err;
    }
    if (attempt === 0) {
      // sensor fell out of sync — reload the storefront to re-warm, then retry once
      try { await warm(); } catch (e) { throw new GameBlockedError(e.message); }
      continue;
    }
    throw new GameBlockedError('Game rate-limited this session. Wait ten minutes before scraping again — their bot protection scores request velocity.');
  }
}

/** Downloads an image the way the SPA itself loads it: an <img> element, not
 *  fetch(). PerimeterX scores XHR/fetch velocity, but plain image loads are
 *  indistinguishable from normal browsing. The pixels are read back through a
 *  same-origin canvas. Returns { data: base64, type } or null. */
export async function fetchGameImage(url) {
  if (!state) return null; // an image never justifies opening a window
  try {
    await ensureSession();
    const result = await state.page.evaluate(async (u) => {
      try {
        const img = new Image();
        const loaded = await new Promise((resolve) => {
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = u;
          setTimeout(() => resolve(false), 12000);
        });
        if (!loaded || !img.naturalWidth) return null;
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d').drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        if (!dataUrl.startsWith('data:image/jpeg')) return null;
        return { data: dataUrl.split(',')[1], type: 'image/jpeg' };
      } catch { return null; }
    }, url);
    return result;
  } catch { return null; }
}

export const gameApi = {
  search(query, currentPage = 0) {
    return callApi('POST', `/occ/v2/game/channel/web/zone/${GAME_ZONE}/products/search?fields=DEFAULT&currentPage=${currentPage}`, { query });
  },
  category(catCode, currentPage = 0) {
    return callApi('POST', `/occ/v2/game/channel/web/zone/${GAME_ZONE}/category/${encodeURIComponent(catCode)}/search?fields=DEFAULT&currentPage=${currentPage}`, { query: '' });
  },
  product(code) {
    return callApi('GET', `/occ/v2/game/channel/web/zone/${GAME_ZONE}/products/${encodeURIComponent(code)}?fields=DEFAULT`);
  },
};

/** Tests the whole chain: browser, PX clearance, API. Used by the scraper status check. */
export async function gameProbe() {
  const r = await gameApi.search('tv', 0);
  return { ok: Array.isArray(r?.products), total: r?.pagination?.totalResults ?? null };
}

/** Shut the browser down — mostly for tests and clean server restarts. */
export async function gameShutdown() {
  try { await state?.ctx?.close(); } catch {}
  state = null;
}
