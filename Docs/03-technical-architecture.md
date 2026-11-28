# Glow Ventures — Technical Architecture

## Product structure
1. Public website.
2. Authenticated dashboard for Client, Employee and Admin.
3. One centralized backend API and database.
4. Android/iOS apps later, using the same API.

## Domains
- Public website: `https://glowventures.org`
- Dashboard: `https://glowventures.org/dashboard` and role-based routes
- API: `https://api.glowventures.org`

Keep the existing `content.glowventures.org` dashboard running during development and migration. Do not cut over or shut it down until the replacement is tested and approved.

## Technology direction
- **Frontend:** React + TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Axios; responsive web app/PWA.
- **Backend:** Node.js + Express + TypeScript; REST API; Mongoose.
- **Database:** MongoDB Atlas, shared by public website, dashboard and future mobile apps.
- **Infrastructure:** Hetzner Cloud VPS, Ubuntu, Nginx, PM2, HTTPS/TLS, GitHub Actions.
- **Integrations:** Cloudinary for managed media/file storage where required; Razorpay for online payments.

## Existing dashboard migration
The current Content Dashboard is React/Vite + JavaScript and Node/Express + CommonJS JavaScript. The target direction is TypeScript, but this must not trigger a rewrite of existing business workflows.
- First inspect and reuse the existing dashboard implementation.
- Preserve current roles, UI, routes, APIs and business rules.
- Migrate JavaScript to TypeScript incrementally where needed.
- Avoid changing database schemas or API contracts without a documented reason and approval.
- Keep old and new deployments available during migration; plan data compatibility and cutover explicitly.

## API and security principles
- One API serves the public website, dashboard and future mobile apps.
- Server is authoritative for authentication, authorization, pricing, service access, order validation and payment state.
- Keep provider secrets on the server; only public client configuration may use `VITE_` variables.
- Preserve secure session handling, CORS allowlists, cookie settings and webhook signature verification.
- Keep payment webhooks idempotent and preserve request-lock/unique-index protections.
- Validate inputs on the server; never trust client-calculated totals.
- Manage API changes carefully so existing dashboard behavior is not broken.

## Main data domains
Inspect and retain existing models before proposing schema changes:
- Users and role/access data
- Services and pricing configuration
- Orders and order snapshots
- Packages and drafts
- Coupons and coupon usage
- Payments and COD collection
- Ad-credit wallets and ledger entries
- Contact submissions
- Request locks and rate-limit buckets

## Files and media
Use Cloudinary or another approved managed storage provider for files/media that need uploading. The current audit found invoice links rather than binary upload/storage. Define access controls, allowed file types and size limits before implementing uploads.

## Authentication and roles
- Roles: Client, Employee, Admin.
- Keep server-side role and ownership checks.
- Preserve existing secure session behavior during migration.
- Do not introduce public self-registration or password recovery unless separately approved.

## Future mobile apps
- React Native + Expo + TypeScript.
- Android and iOS apps use the same backend API and MongoDB data.
- Expo EAS handles app builds/submission; the API remains hosted on Hetzner.
- Review mobile payment and app-store policy requirements when the mobile phase begins.

## Explicitly outside initial scope
- Task Management — separate future module.
- Internal Chat — separate future module.
- Android/iOS app development — later phase.

## Deployment and safety
- Keep MongoDB Atlas external to the VPS.
- Configure Nginx reverse proxy, HTTPS, SPA fallback and API routing.
- Verify production CORS origins, secure cookies, webhook URL/signature and environment variables.
- Never commit `.env`, secrets, database dumps or credentials.
- Do not run seed, migration, test or scheduled-job scripts against production without explicit review.
- Back up data before migrations and test restore procedures.
- Verify DB indexes and transaction-capable MongoDB behavior for workflows that depend on them.

## Implementation order
1. Inspect current repositories and deployment.
2. Define target repository structure and API boundaries.
3. Reuse/migrate the existing dashboard without workflow changes.
4. Integrate the public website.
5. Test roles, orders, pricing, payments, COD, deliverables and data migration.
6. Cut over only after acceptance.
7. Plan mobile apps and separate future modules later.

This is the agreed target direction, not proof of current deployment configuration. Confirm repository state and provider settings before implementation; never infer secrets or production status from this document.
