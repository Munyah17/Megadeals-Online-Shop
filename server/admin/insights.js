import { all, count, get, getSetting, insert, PLATFORM_STORE, run } from './db.js';
import { getConfig } from '../config.js';
import { SOURCE_NAMES } from './sources.js';

const RANGES = { today: "datetime('now','start of day')", week: "datetime('now','-7 days')", month: "datetime('now','-30 days')" };
const daysOf = (d) => ([7, 30, 90].includes(Number(d)) ? Number(d) : 30);
const money = (v) => Math.round((v ?? 0) * 100) / 100;

export const topPages = (range) => {
  const rows = all(`SELECT COALESCE(title,path) title, path, COUNT(*) views FROM events WHERE type IN ('view','search','category') AND created_at>=${Object.hasOwn(RANGES, range) ? RANGES[range] : RANGES.today} GROUP BY path ORDER BY views DESC, title LIMIT 10`);
  // Product views are tracked as "source:sourceId" — resolve them to real product names.
  for (const r of rows) {
    const m = /^(takealot|game|woolworths|mrp):(.+)$/.exec(r.title);
    if (m) {
      const p = get('SELECT name FROM products WHERE source=? AND source_id=?', m[1], m[2]);
      if (p) r.title = p.name;
    }
  }
  return rows;
};

export function track(e) {
  if (!getSetting('intelligence').trackSignals) return;
  insert('events', e);
}
export function pruneEvents() {
  run("DELETE FROM events WHERE created_at < datetime('now', ?)", `-${Math.max(1, Math.trunc(getSetting('intelligence').keepDays) || 120)} days`);
}

/** One entry per day, so quiet days show as zero instead of disappearing. */
function daily(days, rows) {
  const by = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10);
    return { day, orders: by.get(day)?.orders ?? 0, revenue: money(by.get(day)?.revenue) };
  });
}

export function report(range) {
  const days = daysOf(range);
  const since = `-${days - 1} days`;
  const W = "o.finished=1 AND o.status<>'canceled' AND o.created_at>=date('now',?)";
  const t = get(`SELECT COUNT(*) orders, COALESCE(SUM(o.total),0) revenue, COALESCE(SUM(CASE WHEN o.payment_status='completed' THEN o.total END),0) paid FROM orders o WHERE ${W}`, since);
  return {
    days, orders: t.orders, revenue: money(t.revenue), paid: money(t.paid), average: t.orders ? money(t.revenue / t.orders) : 0,
    newCustomers: count("SELECT COUNT(*) FROM customers WHERE created_at>=date('now',?)", since),
    series: daily(days, all(`SELECT date(o.created_at) day, COUNT(*) orders, SUM(o.total) revenue FROM orders o WHERE ${W} GROUP BY 1`, since)),
    products: all(`SELECT i.product_id id, i.name, SUM(i.qty) qty, SUM(i.qty*i.price) revenue FROM order_items i JOIN orders o ON o.id=i.order_id WHERE ${W} GROUP BY i.product_id, i.name ORDER BY revenue DESC LIMIT 10`, since),
    stores: all(`SELECT s.id, s.name, s.type, SUM(i.qty*i.price) revenue, SUM(i.commission) commission FROM order_items i JOIN orders o ON o.id=i.order_id JOIN stores s ON s.id=i.store_id WHERE ${W} GROUP BY s.id ORDER BY revenue DESC LIMIT 10`, since),
    statuses: all("SELECT status, COUNT(*) n FROM orders WHERE finished=1 AND created_at>=date('now',?) GROUP BY status", since),
  };
}

const COST = 'SUM(CASE WHEN i.source_price_zar IS NOT NULL THEN i.qty*(i.price - i.source_price_zar/?) ELSE i.commission END)';

export function intelligence(range) {
  const days = daysOf(range);
  const since = `-${days} days`;
  const W = "created_at>=datetime('now',?)";
  const group = (variant) => {
    const visits = count(`SELECT COUNT(DISTINCT visitor||date(created_at)) FROM events WHERE variant=? AND visitor IS NOT NULL AND ${W}`, variant, since);
    const o = get(`SELECT COUNT(*) orders, COALESCE(SUM(total),0) revenue FROM orders WHERE finished=1 AND status<>'canceled' AND variant=? AND ${W}`, variant, since);
    const profit = get(`SELECT ${COST} p FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.finished=1 AND o.status<>'canceled' AND o.variant=? AND o.${W}`, getConfig().zarToUsd, variant, since).p;
    return { visits, orders: o.orders, conversion: visits ? (100 * o.orders) / visits : 0, average: o.orders ? money(o.revenue / o.orders) : 0, revenue: money(o.revenue), profitPerVisit: visits ? money(profit / visits) : 0 };
  };
  return {
    days, today: count("SELECT COUNT(*) FROM events WHERE created_at>=datetime('now','start of day')"), holdoutPercent: getSetting('intelligence').holdoutPercent,
    personalised: group('personalised'), holdout: group('holdout'),
    strategies: all(`SELECT placement, strategy, SUM(type='impression') views, SUM(type='click') clicks, SUM(type='cart') carts, SUM(type='purchase') orders FROM events WHERE strategy IS NOT NULL AND ${W} GROUP BY placement, strategy ORDER BY clicks DESC LIMIT 20`, since),
    searches: all(`SELECT lower(title) term, COUNT(*) n, MIN(COALESCE(value,0)) results FROM events WHERE type='search' AND ${W} GROUP BY path ORDER BY n DESC LIMIT 12`, since),
    empty: all(`SELECT lower(title) term, COUNT(*) n FROM events WHERE type='search' AND value=0 AND ${W} GROUP BY path ORDER BY n DESC LIMIT 12`, since),
    categories: all(`SELECT title, COUNT(*) n FROM events WHERE type='category' AND ${W} GROUP BY path ORDER BY n DESC LIMIT 40`, since),
    pairs: all(`SELECT a.name a, b.name b, COUNT(DISTINCT a.order_id) n FROM order_items a JOIN order_items b ON a.order_id=b.order_id AND a.id<b.id AND a.product_id<>b.product_id JOIN orders o ON o.id=a.order_id WHERE o.finished=1 AND o.${W} GROUP BY a.product_id,b.product_id HAVING n>1 ORDER BY n DESC LIMIT 10`, since),
    hours: all(`SELECT CAST(strftime('%w',created_at,'+2 hours') AS INTEGER) d, CAST(strftime('%H',created_at,'+2 hours') AS INTEGER) h, COUNT(*) n FROM events WHERE ${W} GROUP BY 1,2`, since),
  };
}

/** Plain checks over the store's own data. Each one says what it found and where to fix it. */
export function insights() {
  const rate = getConfig().zarToUsd;
  const P = 'store_id=? ';
  const out = [];
  const add = (level, n, title, text, to, action) => { if (n) out.push({ level, n, title, text, to, action }); };
  const selling = 'COALESCE(sale_price,price)';
  add('high', count(`SELECT COUNT(*) FROM products WHERE status='published' AND source_price_zar IS NOT NULL AND ${selling} < source_price_zar/?`, rate), 'Selling below cost', 'These products cost more at the retailer than your selling price.', '/admin/ecommerce/bulk-prices', 'Fix prices');
  add('high', count("SELECT COUNT(*) FROM products WHERE status='published' AND in_stock=1 AND price<=0"), 'Published without a price', 'Shoppers can see these products but nobody can order them.', '/admin/ecommerce/products?sort=price&dir=asc', 'View products');
  add('high', count("SELECT COUNT(*) FROM orders WHERE finished=1 AND status='pending' AND created_at<datetime('now','-2 days')"), 'Orders waiting over 2 days', 'New orders that nobody has started processing.', '/admin/ecommerce/orders?status=pending', 'View orders');
  add('medium', count("SELECT COUNT(*) FROM payments WHERE status='pending' AND created_at<datetime('now','-7 days')"), 'Payments pending over 7 days', 'Confirm the money arrived, or cancel the order so its stock is freed.', '/admin/payments/transactions?status=pending', 'View payments');
  add('medium', count("SELECT COUNT(*) FROM stores WHERE status='pending'"), 'Vendor applications to review', 'These sellers are waiting for a decision.', '/admin/marketplace/applications', 'Review');
  add('medium', count(`SELECT COUNT(*) FROM products WHERE ${P} AND link_status='review'`, PLATFORM_STORE), 'Matches to review', 'Possible retailer matches that need a person to confirm.', '/admin/ecommerce/scraper/matches', 'Review matches');
  add('medium', count("SELECT COUNT(*) FROM products WHERE link_status='linked' AND checked_at<datetime('now','-3 days')"), 'Prices older than 3 days', "The scraper hasn't refreshed these recently. Raise requests per minute or check for a paused retailer.", '/admin/ecommerce/scraper', 'Open scraper');
  add('low', count("SELECT COUNT(*) FROM products WHERE status='published' AND images='[]'"), 'No picture', 'Products without a picture rarely sell.', '/admin/ecommerce/products', 'View products');
  add('low', count("SELECT COUNT(*) FROM products WHERE status='published' AND category_id IS NULL"), 'No category', 'Put these in a category so you can price and manage them together.', '/admin/ecommerce/products', 'View products');
  add('low', count("SELECT COUNT(*) FROM products WHERE status='published' AND in_stock=0"), 'Out of stock but published', 'Hide these, or leave them if stock is coming back.', '/admin/ecommerce/products?stock=out', 'View products');
  const margins = all(`SELECT source, COUNT(*) n, AVG(100.0*(${selling}-source_price_zar/?1)/NULLIF(${selling},0)) margin, AVG(${selling}) average FROM products WHERE source IS NOT NULL AND source_price_zar>0 AND status='published' GROUP BY source`, rate);
  return {
    checks: out,
    margins: margins.map((m) => ({ ...m, source: SOURCE_NAMES[m.source] ?? m.source, margin: Math.round(m.margin * 10) / 10, average: money(m.average) })),
    bands: all(`SELECT CASE WHEN ${selling}<10 THEN 'Under $10' WHEN ${selling}<25 THEN '$10 to $25' WHEN ${selling}<50 THEN '$25 to $50' WHEN ${selling}<100 THEN '$50 to $100' WHEN ${selling}<250 THEN '$100 to $250' ELSE '$250 and up' END band, COUNT(*) n, MIN(${selling}) low FROM products WHERE status='published' GROUP BY band ORDER BY low`),
    discounts: all(`SELECT id, name, price, sale_price, ROUND(100*(1-sale_price/price)) off FROM products WHERE status='published' AND in_stock=1 AND sale_price IS NOT NULL AND price>0 ORDER BY off DESC LIMIT 10`),
    adjusted: count('SELECT COUNT(*) FROM products WHERE source IS NOT NULL AND (price_fixed=1 OR ABS(price_factor-1)>0.0001 OR sale_factor IS NOT NULL)'),
  };
}
