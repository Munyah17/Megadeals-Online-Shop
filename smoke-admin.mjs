// Headless smoke test of the admin portal: logs in and walks every nav route,
// capturing page errors, console errors and failed API calls.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:4321';
const ROUTES = [
  '/admin',
  '/admin/ads',
  '/admin/ai-insights',
  '/admin/ai-insights-pro',
  '/admin/blog/categories',
  '/admin/blog/posts',
  '/admin/blog/tags',
  '/admin/contact',
  '/admin/design',
  '/admin/ecommerce/brands',
  '/admin/ecommerce/bulk-prices',
  '/admin/ecommerce/customers',
  '/admin/ecommerce/discounts',
  '/admin/ecommerce/flash-sales',
  '/admin/ecommerce/incomplete-orders',
  '/admin/ecommerce/invoices',
  '/admin/ecommerce/order-returns',
  '/admin/ecommerce/orders',
  '/admin/ecommerce/product-attributes',
  '/admin/ecommerce/product-categories',
  '/admin/ecommerce/product-collections',
  '/admin/ecommerce/product-labels',
  '/admin/ecommerce/product-options',
  '/admin/ecommerce/product-tags',
  '/admin/ecommerce/products',
  '/admin/ecommerce/report',
  '/admin/ecommerce/reviews',
  '/admin/ecommerce/scraper',
  '/admin/ecommerce/shipments',
  '/admin/ecommerce/taxes',
  '/admin/faqs',
  '/admin/faqs/categories',
  '/admin/intelligence',
  '/admin/intelligence/offers',
  '/admin/intelligence/settings',
  '/admin/locations/cities',
  '/admin/locations/countries',
  '/admin/locations/states',
  '/admin/marketplace/applications',
  '/admin/marketplace/settings',
  '/admin/marketplace/stores',
  '/admin/marketplace/withdrawals',
  '/admin/media',
  '/admin/newsletters',
  '/admin/pages',
  '/admin/payments/methods',
  '/admin/payments/transactions',
  '/admin/platform/activity',
  '/admin/platform/backups',
  '/admin/platform/roles',
  '/admin/platform/users',
  '/admin/settings',
  '/admin/simple-sliders',
];

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const problems = [];
const errorsFor = (route) => problems.filter((p) => p.route === route);

page.on('console', (msg) => {
  if (msg.type() === 'error') problems.push({ route: current, kind: 'console', text: msg.text().slice(0, 300) });
});
page.on('pageerror', (err) => problems.push({ route: current, kind: 'pageerror', text: String(err).slice(0, 300) }));
page.on('response', (res) => {
  if (res.url().includes('/api/') && res.status() >= 400) problems.push({ route: current, kind: `api-${res.status()}`, text: res.url().replace(BASE, '').slice(0, 200) });
});

let current = '/admin (login)';
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'shots/00-login.png' });

// Sign in
await page.fill('input[type="email"]', 'admin@megadeals.co.zw');
await page.fill('input[type="password"]', 'MegaDeals2024!');
await page.click('button:has-text("Sign in")');
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/01-dashboard.png' });

const slug = (r) => r.replace(/\/admin\/?/, '').replace(/\//g, '-') || 'dashboard';
for (const route of ROUTES) {
  current = route;
  try {
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `shots/${slug(route) || 'dash'}.png` });
  } catch (e) {
    problems.push({ route, kind: 'nav', text: String(e).slice(0, 200) });
  }
}

console.log(`\nVisited ${ROUTES.length} routes.\n`);
if (!problems.length) console.log('CLEAN — no console errors, page errors or failed API calls.');
else {
  const seen = new Set();
  for (const p of problems) {
    const key = `${p.kind}|${p.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`[${p.kind}] on ${p.route}\n  ${p.text}\n`);
  }
}
await browser.close();
