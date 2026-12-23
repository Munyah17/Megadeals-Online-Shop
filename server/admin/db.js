import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

export const DATA_DIR = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');
export const PRICE_BACKUP_DIR = join(DATA_DIR, 'price-backups');
export const DB_BACKUP_DIR = join(DATA_DIR, 'backups');
for (const dir of [UPLOAD_DIR, PRICE_BACKUP_DIR, DB_BACKUP_DIR]) mkdirSync(dir, { recursive: true });

export const db = new DatabaseSync(join(DATA_DIR, 'megadeals.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT, permissions TEXT NOT NULL DEFAULT '{}', locked INTEGER NOT NULL DEFAULT 0
);

-- type: platform = Global Space Web (scraper-fed), vendor = independent seller
CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'vendor', status TEXT NOT NULL DEFAULT 'pending',
  owner_name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT, business_reg TEXT, sells TEXT,
  description TEXT, logo TEXT, cover TEXT, color TEXT NOT NULL DEFAULT '#206bc4',
  commission_percent REAL, payout_method TEXT, payout_details TEXT, review_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
  role_id INTEGER REFERENCES roles(id), store_id INTEGER REFERENCES stores(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active', last_login_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS users_store ON users(store_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY, user_id INTEGER, user_name TEXT, action TEXT NOT NULL, subject TEXT, ip TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Content that only needs a title, a status and some fields: brands, pages, FAQs, sliders...
CREATE TABLE IF NOT EXISTS records (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL, title TEXT NOT NULL, slug TEXT, status TEXT NOT NULL DEFAULT 'published',
  data TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS records_type ON records(type, id);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL, slug TEXT NOT NULL, sku TEXT, description TEXT, brand TEXT,
  price REAL NOT NULL DEFAULT 0, sale_price REAL, quantity INTEGER, in_stock INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'published', category_id INTEGER REFERENCES records(id) ON DELETE SET NULL,
  images TEXT NOT NULL DEFAULT '[]', tags TEXT NOT NULL DEFAULT '[]', collections TEXT NOT NULL DEFAULT '[]', labels TEXT NOT NULL DEFAULT '[]',
  attributes TEXT NOT NULL DEFAULT '{}', rating REAL, reviews INTEGER,
  source TEXT, source_id TEXT, source_url TEXT, source_price_zar REAL, source_list_zar REAL,
  price_factor REAL NOT NULL DEFAULT 1, sale_factor REAL, price_fixed INTEGER NOT NULL DEFAULT 0,
  link_status TEXT NOT NULL DEFAULT 'none', match TEXT, link_error TEXT, link_id INTEGER,
  details_at TEXT, checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS products_source ON products(source, source_id) WHERE source_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS products_store ON products(store_id, status);
CREATE INDEX IF NOT EXISTS products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS products_link ON products(link_status, checked_at);

CREATE TABLE IF NOT EXISTS product_variants (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  options TEXT NOT NULL DEFAULT '{}', sku TEXT, price REAL, sale_price REAL, in_stock INTEGER NOT NULL DEFAULT 1,
  source_price_zar REAL, source_list_zar REAL, price_factor REAL NOT NULL DEFAULT 1, sale_factor REAL, price_fixed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS variants_product ON product_variants(product_id);

CREATE TABLE IF NOT EXISTS scrape_links (
  id INTEGER PRIMARY KEY, source TEXT NOT NULL, url TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL,
  category_id INTEGER REFERENCES records(id) ON DELETE SET NULL, max_products INTEGER,
  total INTEGER, found INTEGER NOT NULL DEFAULT 0, imported INTEGER NOT NULL DEFAULT 0, cursor TEXT,
  status TEXT NOT NULL DEFAULT 'queued', error TEXT, attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS scrape_problems (
  id INTEGER PRIMARY KEY, source TEXT NOT NULL, item TEXT NOT NULL, product_id INTEGER, problem TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, phone TEXT, address TEXT, city TEXT, status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS customers_email ON customers(email);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT, country TEXT DEFAULT 'ZW', note TEXT,
  finished INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT, payment_status TEXT NOT NULL DEFAULT 'pending', shipping_status TEXT NOT NULL DEFAULT 'not shipped',
  delivery_method TEXT NOT NULL DEFAULT 'delivery',
  subtotal REAL NOT NULL DEFAULT 0, discount REAL NOT NULL DEFAULT 0, discount_code TEXT, shipping REAL NOT NULL DEFAULT 0,
  tax REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0, variant TEXT, ip TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS orders_created ON orders(finished, created_at);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, store_id INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  name TEXT NOT NULL, sku TEXT, image TEXT, options TEXT, price REAL NOT NULL, qty INTEGER NOT NULL, commission REAL NOT NULL DEFAULT 0,
  source TEXT, source_url TEXT, source_price_zar REAL
);
CREATE INDEX IF NOT EXISTS items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS items_store ON order_items(store_id);
CREATE TABLE IF NOT EXISTS order_history (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, text TEXT NOT NULL, user_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE, charge_id TEXT NOT NULL, payer TEXT,
  amount REAL NOT NULL, currency TEXT NOT NULL DEFAULT 'USD', method TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS shipments (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, carrier TEXT, tracking TEXT,
  status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_returns (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE, reason TEXT NOT NULL,
  amount REAL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS withdrawals (
  id INTEGER PRIMARY KEY, store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE, amount REAL NOT NULL,
  method TEXT, details TEXT, status TEXT NOT NULL DEFAULT 'pending', note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY, folder TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, file TEXT NOT NULL UNIQUE, mime TEXT NOT NULL,
  size INTEGER NOT NULL, store_id INTEGER REFERENCES stores(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Shopper signals: page views, searches, category browsing, recommendation clicks
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL, path TEXT, title TEXT, visitor TEXT, variant TEXT, placement TEXT, strategy TEXT,
  value REAL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS events_type ON events(type, created_at);
`);

const statements = new Map();
const prep = (sql) => {
  if (!statements.has(sql)) {
    if (statements.size > 500) statements.clear();
    statements.set(sql, db.prepare(sql));
  }
  return statements.get(sql);
};
export const all = (sql, ...args) => prep(sql).all(...args);
export const get = (sql, ...args) => prep(sql).get(...args);
export const run = (sql, ...args) => prep(sql).run(...args);
export const count = (sql, ...args) => Number(Object.values(get(sql, ...args) ?? { n: 0 })[0] ?? 0);

// Column migrations for databases created before a column existed.
for (const [table, col, ddl] of [
  ['orders', 'delivery_method', "ALTER TABLE orders ADD COLUMN delivery_method TEXT NOT NULL DEFAULT 'delivery'"],
]) {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col)) db.exec(ddl);
}

let depth = 0;
export function tx(fn) {
  if (depth) return fn();
  db.exec('BEGIN IMMEDIATE');
  depth++;
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    depth--;
  }
}

const bind = (v) => (v === null ? null : typeof v === 'boolean' ? Number(v) : typeof v === 'object' ? JSON.stringify(v) : v);

/** Insert/update from an object. Column names come from code, never from request bodies. */
export function insert(table, row) {
  const cols = Object.keys(row).filter((k) => row[k] !== undefined);
  return Number(run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => bind(row[c]))).lastInsertRowid);
}
export function update(table, id, row) {
  const cols = Object.keys(row).filter((k) => row[k] !== undefined);
  if (cols.length) run(`UPDATE ${table} SET ${cols.map((c) => `${c}=?`).join(',')} WHERE id=?`, ...cols.map((c) => bind(row[c])), id);
}

export const parse = (s, fallback) => { try { return JSON.parse(s) ?? fallback; } catch { return fallback; } };
export const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';
export const httpError = (status, message) => Object.assign(new Error(message), { httpStatus: status, expose: true });

/** Paged, sorted, searchable list. `columns` maps public sort keys to SQL. */
export function list({ select, from, where = [], args = [], columns, search = [], defaultSort = 'id' }, query = {}) {
  const w = [...where];
  const a = [...args];
  const q = String(query.q || '').trim();
  if (q && search.length) {
    w.push(`(${search.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ')})`);
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    a.push(...search.map(() => like));
  }
  const clause = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const per = Math.min(Math.max(Math.trunc(Number(query.per)) || 10, 1), 200);
  const page = Math.max(Math.trunc(Number(query.page)) || 1, 1);
  const sort = Object.hasOwn(columns, query.sort) ? columns[query.sort] : columns[defaultSort];
  const dir = query.dir === 'asc' ? 'ASC' : 'DESC';
  return {
    total: count(`SELECT COUNT(*) FROM ${from} ${clause}`, ...a),
    page, per,
    rows: all(`SELECT ${select} FROM ${from} ${clause} ORDER BY ${sort} ${dir} LIMIT ? OFFSET ?`, ...a, per, (page - 1) * per),
  };
}

const SETTINGS = {
  scraper: {
    autoRun: true, autoLinkScore: 92, ignoreBelowScore: 50, refreshHours: 24, requestsPerMinute: 30,
    matchExisting: true, refreshLinked: true, overwriteNames: false, overwriteDescriptions: false, checkBeforeOrder: true,
    imageSize: 'pdpxl', imagesPerProduct: 5, maxOptions: 40, publishImported: true,
  },
  marketplace: { applicationsOpen: true, reviewProducts: false, commissionPercent: 10, minWithdrawal: 20, terms: '' },
  general: {
    siteName: 'MegaDeals', domain: 'megadeals.co.zw', email: '', phone: '', whatsapp: '', address: 'Harare, Zimbabwe', facebook: '', instagram: '', footerText: '',
    deliveryFee: 0, deliveryLabel: 'Delivery', freeDeliveryOver: null,
  },
  design: {
    primary: '#161B3E', accent: '#FFCB2B', background: '#F4F6F9', logoText: 'megadeals', logoSuffix: '.co.zw', radius: 12,
    sections: [
      { id: 'hero', label: 'Hero banner', on: true }, { id: 'benefits', label: 'Benefits strip', on: true }, { id: 'categories', label: 'Category tiles', on: true },
      { id: 'deals', label: 'Deals row', on: true }, { id: 'promos', label: 'Promo tiles', on: true }, { id: 'collections', label: 'Collection rows', on: true },
      { id: 'vendors', label: 'Independent vendors', on: true }, { id: 'newsletter', label: 'Newsletter band', on: true },
    ],
    customCss: '',
  },
  payments: {
    methods: [
      { id: 'bank', name: 'Bank transfer', description: 'Customer pays by bank transfer and you confirm it here', offline: true, enabled: true, instructions: '' },
      { id: 'cod', name: 'Cash on delivery', description: 'Customer pays when the order arrives', offline: true, enabled: false, instructions: '' },
      { id: 'ecocash', name: 'EcoCash (manual)', description: 'Customer sends EcoCash to your number and you confirm it here', offline: true, enabled: false, instructions: '' },
      { id: 'paynow', name: 'Paynow', description: 'Pay via Paynow (Zimbabwe)', enabled: false, fields: ['Integration ID', 'Integration Key'] },
      { id: 'stripe', name: 'Stripe', description: 'Visa and credit card via Stripe', enabled: false, fields: ['Publishable key', 'Secret key'] },
      { id: 'paypal', name: 'PayPal', description: 'Pay directly via PayPal', enabled: false, fields: ['Client ID', 'Client secret'] },
      { id: 'razorpay', name: 'Razorpay', description: 'Visa and credit card via Razorpay', enabled: false, fields: ['Key ID', 'Key secret'] },
    ],
    default: 'bank', secrets: {},
  },
  intelligence: { holdoutPercent: 10, trackSignals: true, keepDays: 120 },
  plugins: { blog: true, ads: true, faqs: true, newsletters: true, contact: true, sliders: true, locations: true, intelligence: true, insights: true },
  internal: {},
};
export function getSetting(key) {
  const row = get('SELECT value FROM settings WHERE key=?', key);
  return { ...structuredClone(SETTINGS[key]), ...(row ? parse(row.value, {}) : {}) };
}
export function setSetting(key, patch) {
  const next = { ...getSetting(key), ...patch };
  run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(next));
  return next;
}
export const cronKey = () => getSetting('internal').cronKey || setSetting('internal', { cronKey: randomBytes(24).toString('hex') }).cronKey;

export function log(req, action, subject = null) {
  insert('activity', { user_id: req?.user?.id ?? null, user_name: req?.user?.name ?? 'System', action, subject, ip: req?.ip ?? null });
}

export const MODULES = ['dashboard', 'products', 'pricing', 'scraper', 'orders', 'customers', 'marketplace', 'payments', 'content', 'design', 'insights', 'media', 'system'];

function seed() {
  if (!get("SELECT id FROM stores WHERE type='platform'"))
    insert('stores', { slug: 'global-space-web', name: 'Global Space Web', type: 'platform', status: 'approved', color: '#161B3E', commission_percent: 0, description: 'The MegaDeals house store. Products are imported automatically from Takealot, Woolworths and Mr Price.' });
  if (!get('SELECT id FROM roles LIMIT 1')) {
    const grant = (level, mods) => Object.fromEntries(mods.map((m) => [m, level]));
    insert('roles', { name: 'Owner', description: 'Full access to everything', permissions: grant('manage', MODULES), locked: 1 });
    insert('roles', { name: 'Manager', description: 'Everything except users, roles and backups', permissions: grant('manage', MODULES.filter((m) => m !== 'system')) });
    insert('roles', { name: 'Catalogue', description: 'Products, prices, scraper and media', permissions: grant('manage', ['dashboard', 'products', 'pricing', 'scraper', 'media']) });
    insert('roles', { name: 'Support', description: 'Orders and customers', permissions: { ...grant('manage', ['orders', 'customers']), ...grant('view', ['dashboard', 'products', 'payments']) } });
  }
  if (!get("SELECT id FROM records WHERE type='country' LIMIT 1")) {
    insert('records', { type: 'country', title: 'Zimbabwe', slug: 'zimbabwe', data: { code: 'ZW' } });
    const cities = { Harare: ['Harare', 'Chitungwiza'], Bulawayo: ['Bulawayo'], Manicaland: ['Mutare'], 'Mashonaland Central': ['Bindura'], 'Mashonaland East': ['Marondera'], 'Mashonaland West': ['Chinhoyi', 'Kadoma', 'Kariba'], Masvingo: ['Masvingo'], 'Matabeleland North': ['Victoria Falls', 'Hwange'], 'Matabeleland South': ['Gwanda', 'Beitbridge'], Midlands: ['Gweru', 'Kwekwe'] };
    for (const [state, names] of Object.entries(cities)) {
      insert('records', { type: 'state', title: state, slug: slugify(state), data: { country: 'Zimbabwe' } });
      for (const c of names) insert('records', { type: 'city', title: c, slug: slugify(c), data: { state } });
    }
  }
}
tx(seed);

export const PLATFORM_STORE = get("SELECT id FROM stores WHERE type='platform'").id;
