// Lifeline test for Game: admin login -> add game link -> run scrape -> verify import.
const API = 'http://localhost:4000/api';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };

let cookie = '';
async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setc = res.headers.get('set-cookie');
  if (setc) cookie = setc.split(';')[0];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text: text.slice(0, 300) };
}

// 1. login
const login = await api('POST', '/auth/login', { email: 'admin@megadeals.co.zw', password: 'MegaDeals2024!' });
console.log('1. login:', login.status, login.json?.user?.email ?? login.text.slice(0, 80));
if (login.status !== 200) fail('login');

// 2. add a game search link
const add = await api('POST', '/admin/scraper/links', {
  links: 'https://www.game.co.za/l/search/?t=hdmi%20cable&q=hdmi%20cable%3Arelevance',
  maxProducts: 8,
});
console.log('2. add link:', add.status, JSON.stringify(add.json)?.slice(0, 160) ?? add.text);
if (add.status !== 200) fail('add link');

// 3. trigger a scrape run
const run = await api('POST', '/admin/scraper/run', {});
console.log('3. run:', run.status, JSON.stringify(run.json)?.slice(0, 120));

// 4. poll status until the game link finishes (browser scraping is slow — generous timeout)
const deadline = Date.now() + 8 * 60 * 1000;
let last = '';
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 8000));
  const st = await api('GET', '/admin/scraper');
  if (st.status !== 200) { console.log('   poll: status', st.status); continue; }
  const s = st.json;
  const gameLink = s.links?.find((l) => l.source === 'game');
  const gameSrc = s.status?.sources?.find((x) => x.id === 'game');
  const line = `running:${s.status?.running} queued:${s.status?.counts?.queued} linked:${gameSrc?.linked ?? 0} link:${gameLink?.status ?? 'none'}${gameLink?.error ? ' err:' + gameLink.error.slice(0, 60) : ''}`;
  if (line !== last) { console.log('  ', line); last = line; }
  if (gameLink?.status === 'done' || (gameSrc?.linked ?? 0) > 0) break;
  if (gameLink?.status === 'error') fail('scrape link errored: ' + gameLink.error);
  if (!s.status?.running && !s.status?.counts?.queued && !(gameSrc?.linked > 0)) {
    // worker idle with nothing imported — check problems
    const prob = s.problems?.[0];
    fail('worker went idle with no game imports' + (prob ? ` — last problem: ${prob.message?.slice(0, 120)}` : ''));
  }
}

// 5. verify imported products
const prods = await api('GET', '/admin/products?source=game&limit=10');
const rows = prods.json?.data ?? prods.json?.products ?? [];
console.log('5. game products in catalogue:', rows.length ?? prods.status);
for (const p of rows.slice(0, 4)) console.log('   ', p.id, '|', String(p.name).slice(0, 44), '| $' + p.price, '|', p.status);
if (!rows.length) fail('no game products imported');
console.log('\nGAME LIFELINE E2E: PASS');
process.exit(0);
