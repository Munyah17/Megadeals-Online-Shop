import takealot from './takealot.js';
import woolworths from './woolworths.js';
import mrp from './mrp.js';

export const ADAPTERS = { takealot, woolworths, mrp };

export const VENDOR_META = Object.fromEntries(
  Object.values(ADAPTERS).map((a) => [a.id, { id: a.id, name: a.name, color: a.color }])
);
