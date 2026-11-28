> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Technical architecture

## Packages and commands

Declared ranges below are package.json values, not claims about deployed versions. Lockfiles govern installed resolution. No Node engines contract is declared.

### client/package.json

| Kind | Package | Declared version |
| --- | --- | --- |
| dependencies | @tailwindcss/vite | ^4.3.3 |
| dependencies | axios | ^1.19.0 |
| dependencies | framer-motion | ^13.1.0 |
| dependencies | lucide-react | ^1.32.0 |
| dependencies | react | ^19.2.8 |
| dependencies | react-dom | ^19.2.8 |
| dependencies | react-router-dom | ^7.18.2 |
| dependencies | sonner | ^2.0.8 |
| dependencies | tailwindcss | ^4.3.3 |
| devDependencies | @eslint/js | ^10.0.1 |
| devDependencies | @types/react | ^19.2.17 |
| devDependencies | @types/react-dom | ^19.2.3 |
| devDependencies | @vitejs/plugin-react | ^6.0.4 |
| devDependencies | eslint | ^10.8.0 |
| devDependencies | eslint-plugin-react-hooks | ^7.1.1 |
| devDependencies | eslint-plugin-react-refresh | ^0.5.3 |
| devDependencies | globals | ^17.7.0 |
| devDependencies | vite | ^8.2.0 |
| devDependencies | vite-plugin-pwa | ^1.3.0 |

| Script | Command |
| --- | --- |
| dev | vite |
| build | vite build --configLoader native |
| lint | eslint . |
| preview | vite preview |

[client/package.json:1](../../client/package.json#L1)

### server/package.json

| Kind | Package | Declared version |
| --- | --- | --- |
| dependencies | bcryptjs | ^3.0.3 |
| dependencies | cors | ^2.8.6 |
| dependencies | dotenv | ^17.4.2 |
| dependencies | express | ^5.2.1 |
| dependencies | jsonwebtoken | ^9.0.3 |
| dependencies | mongoose | ^9.9.3 |
| dependencies | razorpay | ^2.9.8 |

| Script | Command |
| --- | --- |
| test | node --test --experimental-test-isolation=none tests/*.test.js |
| dev | nodemon server.js |
| start | node server.js |

[server/package.json:1](../../server/package.json#L1)

## Frontend composition

main.jsx mounts StrictMode/AuthProvider/BrowserRouter and imports index.css. App supplies route guards/layouts, ScrollToTop, Sonner and NetworkStatus. Auth uses React context; page/component hooks hold operational state. No Redux dependency. useAsyncResource prevents stale responses and supports refresh/setData. Large editors have local helpers rather than one uniform form framework.

Axios uses VITE_API_URL/withCredentials, legacy bearer interception and centralized unauthorized event. NewOrder estimates locally and requests server quotes; backend owns final prices/access. Tailwind4 imports and Vite plugin plus index.css/dashboard.css are active styling. App.css is empty. No current separate dashboard-theme.css/public.css from the rejected redesign is present.

[client/src/main.jsx:1](../../client/src/main.jsx#L1); [client/src/hooks/useAsyncResource.js:1](../../client/src/hooks/useAsyncResource.js#L1); [client/vite.config.js:1](../../client/vite.config.js#L1)

## Backend composition

CommonJS Node/Express5 with Mongoose9. server.js loads dotenv, calls DB connection, configures allowlisted credentialed CORS, raw Razorpay webhook before JSON, public health and ten route families. Controllers coordinate models and utility helpers for pricing/access/session/package/synchronization. Razorpay and MongoDB are the principal integrations; no upload-storage/email provider is established by package or route inspection.

connectDB is called before listen but not awaited in server.js; listening alone is not a database-readiness check. Scheduled activation runs on listen/every60s and some reads; do not start against production for documentation verification.

[server/server.js:1](../../server/server.js#L1); [server/config/db.js:1](../../server/config/db.js#L1)

## Models and ownership

Collection names are expected Mongoose plural conventions, not a production DB query. References do not imply cascading deletion. Controllers are authoritative for authorization/calculations beyond field schemas.

| Model | Expected collection | Fields/relationships | Source |
| --- | --- | --- | --- |
| User | users | Identity/password hash; role client/employee/admin, active/tokenVersion/month-end; serviceAccess group/Service refs. Owns orders/drafts/wallets. | [server/models/User.js:1](../../server/models/User.js#L1) |
| Service | services | Name/slug/group, active/public/order; pricing/options, dynamic/repeatable fields, progress/deliverables. | [server/models/Service.js:1](../../server/models/Service.js#L1) |
| Order | orders | Client User ref; Service item refs + configuration/pricing snapshots and legacy first-item fields; package/coupon/tax/totals, provider/payment/PIN, status/fulfillment histories, invoice/delivery/notes/archive/credit, unique submission key. | [server/models/Order.js:1](../../server/models/Order.js#L1) |
| Package | packages | Service configurations, fixed/calculated price/comparison, active, all/selected User client visibility, creator/updater. | [server/models/Package.js:1](../../server/models/Package.js#L1) |
| OrderDraft | orderdrafts | Client,1–50 mixed configured service entries, title/requirements/coupons/package, active/submitted and submitted Order. | [server/models/OrderDraft.js:1](../../server/models/OrderDraft.js#L1) |
| Coupon | coupons | Normalized code, scope all/service/options, discount targets/type, validity/limits/minimum/usagecount/active. | [server/models/Coupon.js:1](../../server/models/Coupon.js#L1) |
| CouponUsage | couponusages | Coupon/User/Order refs, redemption snapshots/time, unique order+coupon. Stacked-coupon index compatibility helper exists. | [server/models/CouponUsage.js:1](../../server/models/CouponUsage.js#L1) |
| CouponClientUsage | couponclientusages | Unique coupon/client pair and usage count. | [server/models/CouponClientUsage.js:1](../../server/models/CouponClientUsage.js#L1) |
| ContactSubmission | contactsubmissions | Name/email/phone/company/service/message, operational status/time. | [server/models/ContactSubmission.js:1](../../server/models/ContactSubmission.js#L1) |
| AdCreditWallet | adcreditwallets | Client/platform wallet ID, metaAds/googleAds, balancePaise. | [server/models/AdCreditWallet.js:1](../../server/models/AdCreditWallet.js#L1) |
| AdCreditEntry | adcreditentries | Client/Order/actor, platform, issued/applied/released, amountPaise/note; unique order/platform/kind. | [server/models/AdCreditEntry.js:1](../../server/models/AdCreditEntry.js#L1) |
| RequestLock | requestlocks | Synchronization key, expireAt TTL for concurrent operations. | [server/models/RequestLock.js:1](../../server/models/RequestLock.js#L1) |
| RateBucket | ratebuckets | Throttling counter/key, expireAt TTL. | [server/models/RateBucket.js:1](../../server/models/RateBucket.js#L1) |

Wallet/coupon/payment operations depend on transaction/unique-index behavior. Production needs transaction-capable MongoDB and successful indexes/migrations; neither was exercised. TTL deletion is Mongo-scheduled, not immediate. PIN state does not imply PIN TTL. Admin user deletion has no guaranteed cascade/restore.

## Authentication and access

httpOnly JWT cookie/legacy bearer, fresh active user/tokenVersion, mutating-cookie Origin validation; current role checked server-side. Admin/staff middleware is separate. Own order/draft/wallet queries and service/package eligibility enforce ownership/access. Staff operational scope is broad; PIN retrieval is assigned-employee scoped. Client route guard does not explicitly restrict client role. Logout/reset/deactivation invalidate sessions. See [03](03-existing-features.md) for full workflow.

[server/middleware/auth.js:1](../../server/middleware/auth.js#L1); [server/middleware/admin.js:1](../../server/middleware/admin.js#L1); [server/middleware/orderStaff.js:1](../../server/middleware/orderStaff.js#L1)

## Environment names only

Extracted from code; no .env contents were opened. Vite-prefixed settings are browser-visible; never put provider secrets there. Seed/migration/test names are not necessarily production requirements. No values/fallback credentials are included.

| Variable name | Example source |
| --- | --- |
| ADMIN_EMAIL | [server/seedAdmin.js:16](../../server/seedAdmin.js#L16) |
| ADMIN_NAME | [server/seedAdmin.js:14](../../server/seedAdmin.js#L14) |
| ADMIN_PASSWORD | [server/seedAdmin.js:17](../../server/seedAdmin.js#L17) |
| ADMIN_USERNAME | [server/seedAdmin.js:15](../../server/seedAdmin.js#L15) |
| AUTH_COOKIE_SAME_SITE | [server/utils/authSession.js:13](../../server/utils/authSession.js#L13) |
| CLIENT_URL | [server/utils/authSession.js:5](../../server/utils/authSession.js#L5) |
| JWT_SECRET | [server/controllers/authController.js:65](../../server/controllers/authController.js#L65) |
| MIGRATION_MONGO_URI | [server/scripts/previewServiceAccess.js:9](../../server/scripts/previewServiceAccess.js#L9) |
| MONGO_URI | [server/config/db.js:5](../../server/config/db.js#L5) |
| NODE_ENV | [server/scripts/seedSeoDevelopmentServices.js:5](../../server/scripts/seedSeoDevelopmentServices.js#L5) |
| PACKAGE_QA_READ_EXISTING | [server/tests/package-workflow.test.js:278](../../server/tests/package-workflow.test.js#L278) |
| PORT | [server/server.js:61](../../server/server.js#L61) |
| RAZORPAY_KEY_ID | [server/config/razorpay.js:4](../../server/config/razorpay.js#L4) |
| RAZORPAY_KEY_SECRET | [server/config/razorpay.js:5](../../server/config/razorpay.js#L5) |
| RAZORPAY_WEBHOOK_SECRET | [server/controllers/paymentController.js:125](../../server/controllers/paymentController.js#L125) |
| SERVICE_ACCESS_TEST_MONGOD | [server/scripts/startBrowserAccessQA.js:23](../../server/scripts/startBrowserAccessQA.js#L23) |
| VITE_API_URL | [client/src/services/api.js:4](../../client/src/services/api.js#L4) |
| VITE_RAZORPAY_KEY_ID | [client/src/components/RetryOnlinePayment.jsx:28](../../client/src/components/RetryOnlinePayment.jsx#L28) |

MONGO_URI/JWT_SECRET configure persistence/session; CLIENT_URL allowed origins, AUTH_COOKIE_SAME_SITE/NODE_ENV cookies, PORT listener. RAZORPAY_KEY_ID/KEY_SECRET/WEBHOOK_SECRET are server provider settings; VITE_RAZORPAY_KEY_ID public checkout key and VITE_API_URL API base. ADMIN_* seed managed accounts; MIGRATION_MONGO_URI/test variables are utility-specific. Exact required values must be confirmed privately by operators.

## Build and deployment

- Client npm run build invokes vite build --configLoader native; output dist. Preview is local preview, not a hosting contract. Lint script exists. No build/test ran for documentation-only changes.
- Server npm start invokes node server.js. Dev invokes nodemon but nodemon is undeclared; clean-install development must resolve this. Tests use Node’s built-in runner with test-isolation flag; compatible runtime needed.
- Frontend SPA hosting needs non-file routes rewritten to index.html. API base/server is separately deployed. No repository nginx/proxy/container/process-manager deployment specification found; TLS, proxy, origins, webhook and SPA fallback require operator verification.
- Credentialed cross-origin requests require matching CORS and compatible SameSite/Secure cookies. Localhost behavior is not production proof.
- VitePWA uses prompt updates; NetworkStatus registers SW and OnlineOnlyRoute guards login/dashboard/admin/staff. No API runtime cache established. Refund-cancellation is missing from inspected navigation fallback allowlist; verify offline/deep links.
- index.html has viewport/lang/static title, loads Razorpay checkout globally, and declares PNG icon as image/svg+xml. No route metadata system found. Actual CSP/cache headers/installability/performance are unmeasured.

[client/vite.config.js:1](../../client/vite.config.js#L1); [client/index.html:1](../../client/index.html#L1); [client/src/components/NetworkStatus.jsx:1](../../client/src/components/NetworkStatus.jsx#L1)

## Verification limits

No DB query, secret/config values, live payment, authenticated browser or deployment pipeline was inspected. Hosted dashboard fetch could not establish its UI; that does not establish browser unavailability. Code/deployment parity, DB indexes/migrations, current service catalog and production permissions require manual confirmation. Package documentation is not vulnerability certification. Complete endpoint registry: [03](03-existing-features.md).
