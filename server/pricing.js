export const ROUNDING = {
  cent: (v) => Math.round(v * 100) / 100,
  whole: (v) => Math.round(v),
  up99: (v) => Math.max(0.99, Math.ceil(v) - 0.01),
  up95: (v) => Math.max(0.95, Math.ceil(v) - 0.05),
  up5: (v) => Math.ceil(v / 5) * 5,
};
// The epsilon keeps 12.990000000001 at 12.99 instead of pushing it up a dollar.
export function roundPrice(value, mode = 'cent') {
  const cents = Math.round(value * 100) / 100;
  const isUp = mode.startsWith('up');
  return Math.round((ROUNDING[mode] ?? ROUNDING.cent)(isUp ? cents : value) * 100) / 100;
}

// priceUSD = priceZAR / zarToUsd * (1 + markup/100)
export function usdBeforeRounding(priceZAR, vendorId, config) {
  if (!Number.isFinite(priceZAR)) return null;
  const markup = config.vendorMarkups?.[vendorId] ?? config.markupPercent ?? 0;
  return (priceZAR / config.zarToUsd) * (1 + markup / 100);
}

export function priceZarToUsd(priceZAR, vendorId, config) {
  const usd = usdBeforeRounding(priceZAR, vendorId, config);
  return usd == null ? null : roundPrice(usd, config.rounding);
}

export function applyPricing(product, vendorId, config) {
  const showList = config.useListPrice !== false;
  return {
    ...product,
    ...(showList ? null : { listPriceZAR: null, discountPercent: null }),
    priceUSD: priceZarToUsd(product.priceZAR, vendorId, config),
    listPriceUSD: showList ? priceZarToUsd(product.listPriceZAR, vendorId, config) : null,
    markupPercent: config.vendorMarkups?.[vendorId] ?? config.markupPercent ?? 0,
  };
}
