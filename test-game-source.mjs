// End-to-end test of the Game source through the real scraper interface.
import { parseLink, SOURCES } from './server/admin/sources.js';
import { gameShutdown } from './server/admin/game-browser.js';

const fail = (msg) => { console.error('FAIL:', msg); process.exit(1); };

// 1. link parsing — no network
const cases = [
  ['https://www.game.co.za/Electronics-Entertainment/Laptops-Tablets-Computers/Computer-Cables-Adapters/p/000000000000807138', 'product', '000000000000807138'],
  ['https://www.game.co.za/l/search/?t=hdmi%20cable&q=hdmi%20cable%3Arelevance', 'list', 'search:hdmi cable'],
  ['https://www.game.co.za/Home-Appliances/Kitchen-Large-Appliances/Built-In-Ovens/l/c/G3056', 'list', 'cat:G3056'],
];
for (const [url, kind, ref] of cases) {
  const r = await parseLink(url);
  const ok = r.source === 'game' && r.kind === kind && r.ref === ref;
  console.log(ok ? 'parse ok ' : 'parse BAD', url.slice(30, 90), '->', r.kind, r.ref);
  if (!ok) fail('parse mismatch');
}

// 2. search listing through the browser
console.log('\nlaunching browser session (a Chrome window will appear, then minimize)…');
const list = await SOURCES.game.list('search:hdmi cable', undefined);
console.log('list: items', list.products.length, '| total', list.total, '| next', list.next);
if (!list.products.length) fail('empty list');
const one = list.products[0];
console.log('sample:', JSON.stringify({ id: one.id, title: one.title?.slice(0, 44), priceZAR: one.priceZAR, inStock: one.inStock, images: one.rawImages.length, url: one.url?.slice(0, 80) }, null, 1));

// 3. page 2
if (list.next) {
  const p2 = await SOURCES.game.list('search:hdmi cable', list.next);
  console.log('page2: items', p2.products.length, 'first:', p2.products[0]?.title?.slice(0, 40));
  if (p2.products[0]?.id === one.id) console.log('note: page2 first item duplicates page1 — pagination may be off');
}

// 4. product detail
const det = await SOURCES.game.product(one.id);
console.log('pdp:', det ? `ok — ${det.title.slice(0, 40)} | imgs ${det.rawImages.length} | desc ${det.description ? 'yes' : 'no'} | cats ${det.categories.join('>')}` : 'NULL (gone?)');

// 5. refresh batch
const ref = await SOURCES.game.refresh([one.id, '000000000000807138']);
console.log('refresh: got', ref.size, 'of 2');

await gameShutdown();
console.log('\nALL GAME SOURCE TESTS DONE');
process.exit(0);
