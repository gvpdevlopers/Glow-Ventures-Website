# Glow Ventures — Sitemap & Navigation

## Public website
- `/` — Home
- `/about` — About
- `/services` — Services overview
- `/services/seo` — SEO
- `/services/development` — Development
- `/services/pr` — Public Relations
- `/services/content` — Content Production
- `/work` — Work / Case Studies
- `/insights` — Insights / Blog
- `/contact` — Contact
- `/privacy-policy` — Privacy Policy
- `/terms-conditions` — Terms & Conditions
- `/refund-cancellation` — Refund & Cancellation
- `/login` — Client / Staff login

Service detail pages, Work and Insights are proposed pages for the unified public website. Confirm final content and service names before publishing.

## Authenticated platform

### Client
- `/dashboard` — Dashboard
- `/dashboard/new-order` — New Order
- `/dashboard/orders` — Order History
- `/dashboard/orders/:id` — Order Details

### Employee
- `/staff` — Employee Dashboard
- `/staff/orders` — Orders
- `/staff/orders/:id` — Order Details

### Admin
- `/admin` — Admin Dashboard
- `/admin/services` — Services
- `/admin/services/new` — Create Service
- `/admin/services/:id/edit` — Edit Service
- `/admin/coupons` — Coupons
- `/admin/packages` — Packages
- `/admin/orders` — Orders
- `/admin/orders/:id` — Order Details
- `/admin/users` — Users
- `/admin/users/new` — Create User
- `/admin/users/:id` — User Details
- `/admin/cod` — COD Payments
- `/admin/contact-submissions` — Contact Submissions

These authenticated routes retain the current Content Dashboard structure as the initial reference. Preserve route guards and server-side authorization.

## Main navigation
- **Public header:** Home · About · Services · Work · Insights · Contact · Login
- **Client sidebar:** Dashboard · New Order · Order History
- **Employee sidebar:** Dashboard · Orders
- **Admin sidebar:** Dashboard · Services · Coupons · Packages · Orders · Users · COD Payments · Contact Submissions

## Scope notes
- Keep existing dashboard pages and navigation as the initial baseline; do not redesign or remove routes during migration.
- Task Management and Internal Chat are separate future modules and are not part of the initial sitemap.
- Mobile navigation should follow the existing dashboard drawer behavior.
- Confirm whether Work/Insights and all service detail pages launch in phase one before implementation.
