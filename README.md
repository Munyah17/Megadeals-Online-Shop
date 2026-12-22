# Megadeals Online — SA multivendor marketplace

One React Native codebase, two targets: **web** via Vite + react-native-web, **mobile** via Expo.

Aggregates live product search from:

| Vendor | Source | Status |
|--------|--------|--------|
| Takealot | `api.takealot.com` public search REST API | live |
| Woolworths | Constructor.io search (their site search) | live |
| MRP | Klevu search (their site search) | live |

When a vendor is unreachable the app shows sample products flagged **demo** (toggleable in settings).

## Run web

```bash
npm install
npm run dev        # starts vite (:4321) + api (:4000) together
```

Open http://localhost:4321

## Run mobile (Expo)

```bash
npm start          # expo start — scan QR with Expo Go
```

The API client auto-points at `10.0.2.2:4000` on Android emulator and
`localhost:4000` elsewhere; for a physical device, set your LAN IP in
`src/api/client.js` and run `npm run dev:server` on the same network.

## Pricing config

Server-side, persisted to `server/config.store.json` (or set env vars, see `.env.example`):

- `zarToUsd` — ZAR per 1 USD
- `markupPercent` — global markup %
- `vendorMarkups` — `{ takealot: 20 }` style per-vendor overrides
- `vendors.<id>.enabled`, `demoFallback`

Edit live in the app via the ⚙ panel, or:

```bash
curl -X PUT http://localhost:4000/api/config \
  -H 'Content-Type: application/json' \
  -d '{"zarToUsd":18.75,"markupPercent":15,"vendorMarkups":{"takealot":20}}'
```

Price shown = `priceZAR / zarToUsd * (1 + markup/100)`.

## API

- `GET /api/search?q=sneakers&vendors=takealot,mrp&after=<cursor>&sort=price` — merged results + per-vendor status + paging cursor
- `GET /api/browse?vendors=&category=takealot:12&after=&sort=` — full-catalogue browse; empty params = everything from every vendor, interleaved
- `GET /api/categories` — per-vendor department lists (Takealot facets, Woolworths megamenu group-ids, MRP divisions)
- `GET /api/config`, `PUT /api/config`
- `GET /api/vendors/status` — reachability probe per vendor

Category ids are vendor-scoped (`vendor:id`): `takealot:12` (department id),
`woolworths:ncat000003` (Constructor group id), `mrp:Ladies` / `mrp:home` /
`mrp:sport` (Klevu CATNAV term / division catalogue).
