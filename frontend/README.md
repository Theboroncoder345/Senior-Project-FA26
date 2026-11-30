# ParkShare frontend

Run `npm ci`, then `npm run dev -- --host localhost --port 5173 --strictPort`.
Use a running FastAPI backend and set `VITE_API_BASE_URL` if it differs from
`http://127.0.0.1:8000`. Guest browsing is public. Account pages require a real
session. API failures show an error and retry; there is no standalone mock mode.

## Mapbox

Set `VITE_MAPBOX_ENABLED=false` in `frontend/.env` or export it before starting
Vite or building to disable all Mapbox features, even if a token exists. Search
by listing title or address and enter listing addresses and coordinates manually.
The other marketplace features remain available.

To enable maps and autocomplete, set `VITE_MAPBOX_ENABLED=true` and configure a
public, origin-restricted `VITE_MAPBOX_ACCESS_TOKEN`. Restart Vite or rebuild
after changing either setting. Destination suggestions use Search Box sessions.
Listing address suggestions use temporary Geocoding v6 with a 500 ms debounce.
Selecting a suggestion previews it. **Confirm address** queries it once using
permanent geocoding and uses only the matching permanent result to fill the
address and coordinates. The Mapbox account must support permanent geocoding
for confirmation. Hosts can still complete the listing with manual entry.

## Checks

Run `npm test`, `npm run lint`, and `npm run build` from this directory. Address
provider tests intercept fetch and make zero live requests.

The optional browser regression script, `node frontend/tests/demo-smoke.mjs` from
the repository root, creates actual accounts, uploads, listings, and bookings.
Use it only against a disposable database seeded with `database/demo_seed.sql`,
with Mapbox disabled. It uses Playwright if installed separately. Set
`PARKSHARE_PLAYWRIGHT` to the installed package's absolute `index.mjs` path
if needed. Set `PARKSHARE_CHROME` to a local Chrome executable or use Playwright's
installed Chromium. The script defaults to the documented local frontend and API
ports. Override them with `PARKSHARE_TEST_FRONTEND` and `PARKSHARE_TEST_API`.
