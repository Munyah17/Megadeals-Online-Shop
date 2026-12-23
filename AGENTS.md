# Quick Store / MegaDeals — agent notes

Multivendor marketplace (megadeals.co.zw). Storefront in `src/` (react-native-web), admin portal in `src/admin/`, backend in `server/` (Express + better-sqlite3, DB at `server/data/megadeals.db`).

## Ownership boundary (important when two sessions work in parallel)
- Admin portal session owns: `src/admin/**`, `server/admin/**`, `admin.html`
- Storefront session owns: `src/**` (root), `server/index.js`, `server/adapters/**`, `server/config.js`
- Shared server files mean API 500s can be transient while the other session edits/restarts — re-test before assuming a bug.

## Run
- API: `node server/index.js` (port 4000). First run prints an admin setup code to the console; also in `server/data/setup-code.txt`.
- Dev UI: `node_modules/.bin/vite` (port 4321) — `/admin` and `/vendor` rewrite to `admin.html`; `/api` proxies to 4000.
- Admin login (dev): admin@megadeals.co.zw / MegaDeals2024! — vendor login: tendai@example.com / VendorPass123

## Verify
- `node smoke-admin.mjs` — headless walk of all 53 admin routes, reports console/page/API errors (uses system Chrome via playwright; the bundled ms-playwright chromium install is incomplete).
- `node smoke-lifeline.mjs` — end-to-end: add Takealot scrape link via UI, run scrape, verify import, bulk-price preview.
- `node smoke-vendor.mjs` — vendor portal walkthrough.
- Compile check: `node_modules/.bin/esbuild src/admin/main.tsx --bundle --outfile=/tmp/x.js --loader:.tsx=tsx --loader:.ts=ts --jsx=automatic --external:react --external:react-dom --external:react-dom/client`

## Public-API secrecy rules (hard requirements — the owner is strict about this)
- Browsers must NEVER see: supplier names (Takealot/Game/Woolworths/Mr Price), ZAR cost prices, markup %, exchange rate, vendor toggles, supplier API endpoints, supplier product URLs.
- `/api/config` returns ONLY `vendorMeta` (display names/colors). Scraped-product badges all read "Global Space Web"; independent vendor items use their store name.
- `applyPricing` in server/pricing.js strips priceZAR/listPriceZAR/url/markupPercent — keep it that way for anything public-facing. Internal admin APIs may still see supplier data (staff do the sourcing).
- **Alias layer: `server/conceal.js` is the single codec.** Supplier vendor ids never appear in public payloads: `takealot/woolworths/mrp` become `g1/g2/g3`; product id prefixes `tal-/ww-/mrp-/game-` become `p1-/p2-/p3-/p4-`; category refs are re-scoped the same way. Inbound params (`vendors`, `category`, order item ids) are decoded back server-side. If you add a public endpoint that touches products/categories/vendors, it MUST pass through `concealProduct`/`encodeVendor` — check `/api/search` for the pattern.
- **Images: browsers must never connect to supplier CDNs** (the network tab is inspectable). All public image URLs are rewritten to `/api/img/<base64url>`; the server streams them, caches to `server/data/imgcache/` permanently, and falls back to the warm Game browser session when PerimeterX blocks a plain fetch. `src/components/collection-images.ts` uses files downloaded into `server/data/uploads/collections/` — never hardcode a supplier CDN url in frontend code.

## Catalogue-first architecture (since 2026-12-23)
- `/api/search` serves from the LOCAL database whenever coverage is rich (>=12 matches) — no retailer API exposure per customer. Live listings only supplement sparse queries, and `autoImportLive` in scraper.js seeds the catalogue from them automatically.
- `/api/browse` is still live-driven (homepage feed). Category browse UX is the storefront session's domain.
- Mass crawling: scrape_links rows seed the crawler continuously (autoRun scheduler, 60 req/min/lane). takealot departments crawl via `filter=Type%3A<id>` refs, woolworths via `browse/group_id/<gid>`, mrp via wildcard `["<division>","SEARCH","*"]`, game via `search:<term>` sweeps (PX-paced).
- Crawled products import without details; the details_at-NULL queue hydrates descriptions/galleries continuously.

## Checkout / delivery contract (for the storefront session)
- `POST /api/orders` accepts `deliveryMethod: 'pickup' | 'delivery'` (default delivery).
- Pickup: free, no address required. Response includes `pickupPoints: [{store,address,city,phone}]` — one per store in the order. NOTE: Global Space Web's store profile needs its pickup address filled in or these are null.
- Delivery: address+city required. NO fee at checkout — quote-after-ordering model. Response includes `deliveryNote: "Delivery fee will be confirmed by phone before payment."` Staff set the real courier fee on the order in the admin (Set fee button); the total updates while payment is pending.
- Order rows carry `delivery_method`. Vendor order lists include it.

## Platform model
- PLATFORM_STORE = "Global Space Web" (type 'platform') — all scraped products publish under it; scraper never touches vendor products.
- Vendors apply at `/api/vendors/apply` (public), admin approves at `/api/admin/stores/:id/status`. Vendor users have `role=null` + `storeId` set — that's how the UI detects them.
- Scraper supports Takealot, Woolworths, Mr Price and Game.
- **Game scraping architecture** (game.co.za is SAP Commerce OCC behind PerimeterX):
  - `server/admin/game-browser.js` — persistent HEADED Chrome (real browser, `server/browser/game-profile`, webdriver flag hidden, window minimized after warmup). Headless is always detected; plain HTTP passes a handful of requests then 412s for hours.
  - API calls go through in-page `fetch()` to the store's own OCC endpoints — exactly what their SPA does. Endpoints discovered from their webpack bundle:
    - `POST /occ/v2/game/channel/web/zone/G205/products/search?fields=DEFAULT&currentPage=N` body `{"query":"..."}` (pagination is a URL param, NOT in the body)
    - `POST .../category/{catCode}/search?...` body `{"query":""}`; category public URLs end `/l/c/{code}`
    - `GET .../products/{code}?fields=DEFAULT` — detail. Product public URLs end `/p/{code}`
  - MIN_GAP 3s between calls — velocity is what PX scores. A full 368-product import ran clean in one pass.
  - If PX shows press-and-hold, the scrape errors with instructions; an admin holds it once in the browser window and re-runs.
  - Game has NO live-search adapter by design (visitor traffic would burn the PX session). Its products reach the storefront via the catalogue splice — see IMPORT_ONLY_SOURCES in catalogue.js.
- Game regression tests: `node test-game-source.mjs` (parse/list/detail/refresh direct) and `node test-game-e2e.mjs` (admin API lifeline).
- Windows/git-bash: heredoc file writes are unreliable — use the file writer tool. `sed` with parentheses in patterns breaks; use python for edits.
