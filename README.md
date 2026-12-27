# Softyen · Chennai

[Customer website](https://softyen.vercel.app/) · [Admin dashboard](https://softyen.vercel.app/admin/)

Softyen accepts takeaway orders. Customers choose Cash, UPI or Card and pay at pickup.

## Repository

- The root contains Home, Menu, Cakes, Galleria, About and Contact, plus shared scripts, styles and assets.
- `data.js` contains the base catalogue. Use the owner dashboard to publish menu changes.
- `backend/admin/` contains the React dashboard. Owners manage orders, accounts, hours, analytics and reports. Staff can view order history and confirm payments.
- `supabase/functions/` contains the Edge Functions. Database scripts and operational instructions are in [backend](backend/README.md).

## Build and deployment

Run from the repository root with Node.js 22 and the production build variables supplied through your environment.

```sh
npm ci --prefix backend --include=dev
node backend/build-site.cjs
```

Vercel serves the generated `dist/` directory. Pushes to `softyen-site-v2` trigger [production deployment](.github/workflows/deploy.yml). Keep environment files and secrets out of Git. Only the Supabase URL and publishable key belong in the browser configuration.

Apply database migrations and deploy changed Edge Functions separately. The owner report runs at 10:27 PM IST. Supabase keeps seven calendar days of encrypted business snapshots taken at 10:25 PM IST.
