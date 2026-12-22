// Vendor portal smoke test: sign in as the approved vendor, walk the portal.
import { chromium } from 'playwright';

const BASE = 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => console.log(`PAGEERROR: ${String(err).slice(0, 250)}`));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) console.log(`CONSOLE: ${m.text().slice(0, 200)}`); });

await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'tendai@example.com');
await page.fill('input[type="password"]', 'VendorPass123');
await page.click('button:has-text("Sign in")');
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/vendor-1-dash.png' });
console.log('landed on:', page.url());

for (const [route, shot] of [['/vendor/products', 'vendor-2-products'], ['/vendor/orders', 'vendor-3-orders'], ['/vendor/payouts', 'vendor-4-payouts'], ['/vendor/store', 'vendor-5-store']]) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shots/${shot}.png` });
  console.log('visited', route);
}
console.log('DONE');
await browser.close();
