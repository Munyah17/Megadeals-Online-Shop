import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUNDING } from './pricing.js';

const STORE = process.env.CONFIG_STORE || join(dirname(fileURLToPath(import.meta.url)), 'config.store.json');

const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const defaults = () => ({
  // ZAR per 1 USD. Price USD = priceZAR / zarToUsd * (1 + markup/100)
  zarToUsd: num(process.env.ZAR_TO_USD, 18.75),
  markupPercent: num(process.env.MARKUP_PERCENT, 12),
  vendorMarkups: {}, // { vendorId: percent } — overrides markupPercent
  rounding: 'cent', // see ROUNDING in pricing.js
  useListPrice: true, // retailer's crossed-out price becomes our regular price
  takealotApi: 'https://api.takealot.com/rest/v-1-19-0',
  vendors: {
    takealot: { enabled: envBool('VENDOR_TAKEALOT', true) },
    woolworths: { enabled: envBool('VENDOR_WOOLWORTHS', true) },
    mrp: { enabled: envBool('VENDOR_MRP', true) },
    game: { enabled: envBool('VENDOR_GAME', true) },
  },
  demoFallback: envBool('DEMO_FALLBACK', true),
});

function envBool(key, fallback) {
  const v = process.env[key];
  if (v === undefined) return fallback;
  return v === 'true' || v === '1';
}

let config = defaults();
if (existsSync(STORE)) {
  try {
    config = merge(defaults(), JSON.parse(readFileSync(STORE, 'utf8')));
  } catch { /* corrupt store — keep env defaults */ }
}

function merge(base, override) {
  const out = { ...base, ...override };
  out.vendorMarkups = { ...base.vendorMarkups, ...override.vendorMarkups };
  out.vendors = { ...base.vendors, ...override.vendors };
  return out;
}

export function getConfig() {
  return config;
}

export function updateConfig(patch) {
  const next = merge(config, sanitize(patch));
  config = next;
  writeFileSync(STORE, JSON.stringify(next, null, 2));
  return next;
}

function sanitize(patch) {
  const out = {};
  if (patch.zarToUsd != null) out.zarToUsd = num(patch.zarToUsd, config.zarToUsd);
  if (patch.markupPercent != null) out.markupPercent = Math.max(0, Number(patch.markupPercent) || 0);
  if (patch.demoFallback != null) out.demoFallback = !!patch.demoFallback;
  if (Object.hasOwn(ROUNDING, patch.rounding ?? '')) out.rounding = patch.rounding;
  if (patch.useListPrice != null) out.useListPrice = !!patch.useListPrice;
  if (patch.takealotApi != null && /^https:\/\/api\.takealot\.com\/rest\/v-[\d-]+$/.test(patch.takealotApi)) out.takealotApi = patch.takealotApi;
  if (patch.vendorMarkups && typeof patch.vendorMarkups === 'object') {
    out.vendorMarkups = {};
    for (const [k, v] of Object.entries(patch.vendorMarkups)) {
      if (v == null || v === '') { out.vendorMarkups[k] = null; continue; } // null = use the global markup
      out.vendorMarkups[k] = Math.max(0, Number(v) || 0);
    }
  }
  if (patch.vendors && typeof patch.vendors === 'object') {
    out.vendors = {};
    for (const [k, v] of Object.entries(patch.vendors)) {
      if (v && typeof v === 'object') out.vendors[k] = { enabled: !!v.enabled };
    }
  }
  return out;
}
