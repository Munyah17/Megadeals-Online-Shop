// End-to-end test of the two lifeline features through the real UI:
//  1. Product Scraper — paste a Takealot search link, run the scrape, watch products import
//  2. Bulk Price Updater — preview a percentage change over the imported products
import { chromium } from 'playwright';

const BASE = 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fail = (msg) => { console.log(`FAIL: ${msg}`); process.exitCode = 1; };
page.on('pageerror', (err) => console.log(`PAGEERROR: ${String(err).slice(0, 250)}`));

// Sign in
await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'admin@megadeals.co.zw');
await page.fill('input[type="password"]', 'MegaDeals2024!');
await page.click('button:has-text("Sign in")');
await page.waitForSelector('text=Dashboard', { timeout: 10000 });
console.log('1. signed in');

// --- Scraper: add a link -------------------------------------------------
await page.goto(`${BASE}/admin/ecommerce/scraper`, { waitUntil: 'networkidle' });
await page.click('button:has-text("Scrape links")');
await page.waitForTimeout(500);
await page.screenshot({ path: 'shots/life-1-links-tab.png' });

// find the textarea/input for links
const linkBox = page.locator('textarea').first();
await linkBox.fill('https://www.takealot.com/all?_sb=1&_r=1&qsearch=hdmi%20cable');
// set max to 8 if there's a max field
const maxInput = page.locator('input[type="number"]').first();
if (await maxInput.count()) await maxInput.fill('8');
await page.click('button:has-text("Queue for scraping")');
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/life-2-link-added.png' });
const linksVisible = await page.locator('text=takealot.com').count();
console.log(`2. link added — takealot.com visible ${linksVisible} time(s)`);
if (!linksVisible) fail('scrape link did not appear in the table');

// --- Run the scrape -------------------------------------------------------
// find Run now on overview
await page.click('button:has-text("Overview")');
await page.waitForTimeout(500);
const runBtn = page.locator('button:has-text("Run")').first();
if (await runBtn.count()) {
  await runBtn.click();
  console.log('3. scrape run triggered — waiting for import (up to 90s)');
} else {
  console.log('3. no Run button found — checking if auto-running');
}
// poll the overview for imported products
let linked = 0;
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(3000);
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  const text = await page.locator('body').innerText();
  const m = text.match(/(\d+)\s*\n?\s*Linked/);
  linked = m ? +m[1] : 0;
  if (linked > 0) break;
}
await page.screenshot({ path: 'shots/life-3-after-run.png' });
console.log(`4. linked products after run: ${linked}`);
if (!linked) {
  // maybe auto-import needs the cron-style run; check the links table state
  await page.click('button:has-text("Scrape links")');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/life-3b-links-state.png' });
  console.log('   (captured links table state for diagnosis)');
}

// --- Products page shows them ---------------------------------------------
await page.goto(`${BASE}/admin/ecommerce/products`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/life-4-products.png' });
const bodyText = await page.locator('body').innerText();
const recMatch = bodyText.match(/in (\d+) records/);
console.log(`5. products table: ${recMatch ? recMatch[1] : '?'} records`);

// --- Bulk price preview ----------------------------------------------------
await page.goto(`${BASE}/admin/ecommerce/bulk-prices`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
// percent field should default to something; set 10 and preview
const percentInput = page.locator('input[type="number"]').first();
await percentInput.fill('10');
await page.click('button:has-text("Preview")');
await page.waitForTimeout(3000);
await page.screenshot({ path: 'shots/life-5-preview.png' });
const previewText = await page.locator('body').innerText();
if (/Nothing to preview/i.test(previewText)) fail('bulk price preview produced nothing');
else console.log('6. bulk price preview rendered');

console.log('\nDONE');
await browser.close();
