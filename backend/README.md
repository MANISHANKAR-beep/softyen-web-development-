# Softyen local takeaway API

Run with Node 24 from backend using npm ci, npm test, then npm start.
Uses the trusted site data.js file. Local PGlite data disappears on exit.
Use synthetic data only. Do not expose this server or serve the repository root publicly.
Set STAFF_TOKEN and OWNER_TOKEN to distinct random secrets (32+ characters)
before startup to enable bearer access to GET /api/v1/orders and owner-only
GET /api/v1/summary. Unset credentials disable access.

Example in Bash (reuse the same key for retries)

    key=$(node -p 'crypto.randomUUID()')
    curl http://127.0.0.1:3100/api/v1/orders -H "Idempotency-Key: $key" -H "Content-Type: application/json" -d '{"name":"Test","phone":"9000000000","payment":"at_pickup","items":[{"id":"softy|Vanilla Cup / Cone","quantity":2}]}'

Cake lines require grams and a future order-level pickup timestamp with offset.
Example line is {"id":"eggless|Vanilla","grams":500,"quantity":1,"extras":["Drawing"]}.
Amounts use INR paise. No funds are taken. Before production add durable storage,
individual accounts, abuse controls, shop scheduling rules and verified payments.

## Admin desk
Run npm run demo for isolated in-memory sample orders. Use the two local links
printed in the terminal for owner and staff. Never share these test links.
For local persistence set ORDER_DB to an absolute directory outside the
website and run npm run build followed by npm start. Open the server root
and enter the corresponding bearer key. Use one process per database.
The dashboard polls every 15 seconds. Sign out clears the key from memory.

## Supabase staging
Run schema.sql once in a fresh project as the database owner. Keep softyen
outside the Data API exposed schemas. Create staff and owner accounts in
Supabase Auth, disable public signup and configure server-only environment
variables before starting the API.

- SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for the project
- OWNER_USER_ID and STAFF_USER_IDS (comma-separated Auth UUIDs)
- DATABASE_URL for a TLS PostgreSQL connection without query options.
  Use a private server role with schema usage and SELECT/INSERT on orders
  and appropriate RLS policies, or the table owner for isolated staging.
  Set NODE_EXTRA_CA_CERTS to the trusted Supabase CA file if needed.

The server checks Supabase Auth on protected requests. Access tokens are
kept in memory and expire according to the project settings. Sign out clears
the local browser session only. No refresh tokens are returned to the UI.
For local bearer-only testing open the root with # followed by a test token.
Use a separate sample project before accepting real orders. Add rate limiting
and verify project policies and certificate validation before public access.

## Read-only Supabase owner preview
After schema.sql and dashboard.sql, provision the verified user explicitly in
softyen.admin_roles using a trusted SQL session. Only owner can use this RPC.
Run node --env-file=.env.local live.cjs with SUPABASE_URL and
SUPABASE_PUBLISHABLE_KEY. This preview uses Supabase Auth and the read-only
RPC directly. Keep the sample demo separate. No database password needed.

## Dashboard features
Order dates use Asia/Kolkata. The overview groups orders by creation date and
the cake calendar groups orders by pickup date. The chart counts confirmed
orders, while paid revenue requires paymentStatus equal to paid.
The menu editor uses the storefront catalog at build time and stores drafts
only in localStorage. Refresh preferences are per browser. No staff invitations,
payment collection or visitor tracking are triggered by this interface.

## Versioned menu
Apply menu.sql after dashboard.sql. Use npm run build, node menu.test.cjs,
then node start-preview.cjs from backend with the existing local preview secrets.
The owner reviews and publishes all edits together. Version zero uses data.js.
Each later version is a full snapshot. The read API exposes only menu fields
(including availability), never owner IDs. Drafts stay local. Simulated publishes
on /trial/ are session-only and do not modify checkout.
The /pickup/ storefront fetches the published menu on page load. The server
rechecks products on each new order. Publish affects the connected preview only.

## Connected accounts
For a fresh project apply staff.sql followed by owners.sql after dashboard.sql
and order-actions.sql. Deploy ../supabase/functions/create-staff separately.
The connected dashboard uses softyen_team for role-specific orders. Owners
manage accounts, orders and the menu. Staff receive read-only order history.
Keep SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in backend/.env.local and
PICKUP_KEY in backend/.env.pickup. Never commit these files. The storefront
deployment excludes both backend/ and supabase/.

## Owner analytics

Run `npm test` and `node analytics.test.cjs` from this directory for the local
order and database checks. The browser preview uses simulated data. No
database connection is required for these tests.

For a release, apply `analytics.sql` once after the existing orders and admin
roles schema, then update the pickup function with the existing bundle from
`edge-files.cjs`, then release the storefront and admin build. Do not enable
the browser code ahead of CORS support for the visit header. The edge handler
accepts measurements only from the configured storefront origin. The reporting
RPC requires an authenticated owner. Staff can still confirm payments.

The browser sends random IDs, event kind, page name, device class and a
source category. It skips measurement when storage is unavailable, Global
Privacy Control is on or Do Not Track is set. Browser IDs expire after 90 days.
A visit ends after 30 minutes without a recorded action or at midnight in
Chennai. The database periodically removes activity and attribution rows
older than 93 days during new event writes. This does not remove orders.

An order is attributed only after the checkout handler persists it. Attribution
is best effort and never changes the order or the price. Browser counts are
estimates. Untracked orders still count in sales. Only counter payments marked
paid count toward revenue. Historical visitor data cannot be reconstructed
from order history.
