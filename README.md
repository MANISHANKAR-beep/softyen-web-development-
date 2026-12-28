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

### Public launch

Use the Vercel build command above to generate the public pages, metadata, policy links, sitemap and counter cards in `dist/`. The admin dashboard and counter cards use noindex and stay out of the sitemap. Crawlers must be able to read the noindex directive. Sign-in and database permissions protect the dashboard.

* Before enabling QR attribution, apply `backend/analytics.sql` and deploy the pickup function with its generated pricing and menu modules. This upgrade preserves existing visits. Run `node --test backend/launch.test.cjs` after the site build and `node --test analytics.test.cjs` inside backend.
* Review the text in `backend/policies.html`, business contacts and actual product allergen guidance before launch. Set `SOFTYEN_FSSAI` only to the shop's verified 14-digit licence or registration number.
* `SITE_ORIGIN` defaults to https://softyen.vercel.app. When switching to a custom domain, configure DNS, TLS and a canonical redirect in Vercel. Update the allowed origin in the pickup function and review the Web Push contact in push.ts. Recheck checkout, analytics and notifications on the new origin. Browser storage and push subscriptions are origin-specific.
* Verify the domain in Search Console using DNS, or set `GOOGLE_SITE_VERIFICATION` to the URL-prefix property's HTML verification token and rebuild. Submit `/sitemap.xml`, inspect the homepage and menu, and validate the local business markup. Check the Business Profile address, hours and phone before linking the website and menu.
* `/shop-qr.html` prints on A5 with a download-ready vector at `/shop-qr.svg`. Set `GOOGLE_REVIEW_URL` to the verified Business Profile review link and rebuild to generate `/review-qr.html`. Scan the proof at print size before ordering copies. A review scan opens Google directly and isn't counted as a store menu visit.
* Analytics → Traffic counts tracked visits that use the menu QR link. A scan starts a QR visit when the previous source was different. Consecutive scans share the active QR visit until 30 minutes of inactivity or midnight in Chennai. The paid rate is visits with at least one confirmed paid order divided by tracked QR visits. A copied link also counts, and blocked tracking and separate devices can affect results.
