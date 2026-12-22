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

## Platform model
- PLATFORM_STORE = "Global Space Web" (type 'platform') — all scraped products publish under it; scraper never touches vendor products.
- Vendors apply at `/api/vendors/apply` (public), admin approves at `/api/admin/stores/:id/status`. Vendor users have `role=null` + `storeId` set — that's how the UI detects them.
- Scraper supports Takealot, Woolworths, Mr Price. **Game is NOT implemented** (PerimeterX requires browser automation) — `SOURCES` in `server/admin/sources.js` deliberately excludes it.
- Windows/git-bash: heredoc file writes are unreliable — use the file writer tool. `sed` with parentheses in patterns breaks; use python for edits.
