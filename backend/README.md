# Softyen local takeaway API

Run with Node 24 from backend using npm ci, npm test, then npm start.
Uses the trusted site data.js file. Local PGlite data disappears on exit.
Use synthetic data only. Do not expose this server or serve the repository root publicly.
Set STAFF_TOKEN and OWNER_TOKEN to distinct random secrets (32+ characters)
before startup to enable bearer access to GET /api/v1/orders and owner-only
GET /api/v1/summary. Unset credentials disable access.

Example in Bash (reuse the same key for retries)

    key=$(node -p 'crypto.randomUUID()')
    curl http://127.0.0.1:3100/api/v1/orders -H "Idempotency-Key: $key" -H "Content-Type: application/json" -d '{"name":"Test","phone":"9000000000","payment":"at_pickup","items":[{"id":"softy|Vanilla Cup","quantity":2}]}'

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

### Phase 3 rollout

1. After the earlier migrations including staff push, login IDs and ordering, apply business.sql once. Activity starts at installation. Run node business.test.cjs locally to check permissions.
2. Deploy the updated pickup function before updating the admin bundle and push worker. Overview and reports use payment confirmation time in Chennai. Customers are grouped by phone, so shared numbers combine histories.
3. Apply daily-auth.sql, daily-report.sql and snapshots.sql in sequence (install order-numbers.sql and gallery.sql before snapshots.sql). Vault holds both generated secrets. At 22:25 IST the snapshot job verifies encrypted business records and keeps seven calendar days within this project. Restore only into staging by decrypting payload with extensions.pgp_sym_decrypt and the softyen_snapshot_key from Vault. At 22:27 IST subscribed owner devices get a private link to today’s report. Test with an owner device and confirm staff devices receive no summary.
4. Keep a second trusted owner for password recovery through Staff. If everyone is locked out, the project administrator must verify the owner offline and match softyen.login_ids.user_id and softyen.admin_roles to the correct Supabase Auth user before resetting that user's password through Auth. Never edit hashes or grant a role to bypass sign-in.

### Encrypted daily business snapshots

On a private backup host with age and a compatible PostgreSQL client, configure PGHOST, PGUSER, PGDATABASE, PGSSLROOTCERT and PGPASSFILE (mode 0600) for a dedicated read-only connection with full read access to the six listed tables. Set BACKUP_DIR to an absolute private mounted offsite directory and AGE_RECIPIENT to the age public recipient. Keep the private identity offline. Keep configuration and backups outside the repo. With these variables in the scheduler environment, an example UTC cron entry for 22:25 IST is

    25 16 * * * /srv/softyen/backend/ops/backup.sh

Monitor exit status, free space and snapshot age. Configure retention on the backup destination. Snapshots contain personal data. They cover orders, order activity, menu versions, ordering policy, daily counters and gallery metadata. Photos in object storage require a separate copy. Retain separate full database and Auth backups for disaster recovery.

Verify on an isolated recovery host with Bash pipefail enabled

    set -o pipefail
    age -d -i "$OFFLINE_IDENTITY" "$SNAPSHOT" | pg_restore --file=/dev/null

Test restore to an isolated, empty matching schema with required reference rows, identity mappings and no outbound triggers. Disable the assign_order_number and check_order_policy triggers on the isolated orders table before importing historical rows. Re-enable them after restoration and verify that a synthetic order continues the correct daily sequence. Use pg_restore --exit-on-error --single-transaction against that test database and compare order counts and payment totals. Never pipe directly into production.

### Phase 6.1 review

Apply reliability.sql after the account, alert and snapshot migrations, before releasing the updated pickup function and admin app. Report history begins with the first logged dispatch. A provider response cannot confirm that a phone displayed an alert. The dashboard has no access to the laptop.

### Windows independent copy

Only use an organisation-managed OneDrive with permission to store business customer records. Keep the sync folder private. Use the existing signed-in sync client. No Microsoft credentials are needed by this script.

1. Install PowerShell 7.4 or later, age and a PostgreSQL client compatible with the server. Make age and pg_dump available on PATH. Copy ops/backup.ps1 to a stable, owner-only directory under %LOCALAPPDATA%\SoftyenBackup outside OneDrive.
2. Create an age key pair on a trusted offline device. Keep the private identity offline with a recovery copy. Transfer only the public recipient. Configure a dedicated read-only database user for the four tables above, the database CA and a libpq password file restricted to the task user. Keep these files outside OneDrive and Git.
3. Create %LOCALAPPDATA%\SoftyenBackup\config.json with the actual local paths and connection details. The example uses placeholders.

```json
{
  "PGHOST": "database hostname",
  "PGUSER": "backup_reader",
  "PGDATABASE": "postgres",
  "PGSSLROOTCERT": "C:/private/db-ca.crt",
  "PGPASSFILE": "C:/private/pgpass.conf",
  "OneDriveRoot": "C:/Users/your-user/OneDrive - ELCOT",
  "Recipient": "age1..."
}
```

4. Run `pwsh -NoProfile -File .\backup.ps1` from the script directory. Check OneDrive online for the dated .dump.age file in Softyen Backups. Download a copy to an isolated machine and use age to decrypt it outside cloud storage. Check pg_restore --list, restore into an isolated matching schema and compare totals.
5. After verification, run `pwsh -NoProfile -File .\backup.ps1 -Schedule` once under your normal Windows account. Check Task Scheduler for Softyen encrypted snapshot. It starts at 10:25 PM India time and requests wake and catch-up. Stay signed in with sync running and internet connected. Power, sleep settings and network delays can prevent completion by 10:30 PM. Check last result, cloud sync, storage quota and retention regularly. No old exports are deleted automatically.
