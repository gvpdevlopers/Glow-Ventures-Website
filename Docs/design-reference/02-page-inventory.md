> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Page and route inventory

PublicLayout provides shared header/footer. DashboardLayout is client-intended; AdminLayout changes menu for admin/employee. ProtectedRoute checks authentication, not client role; AdminRoute requires admin and OrderStaffRoute admits admin/employee. OnlineOnlyRoute wraps login/operational areas. Backend permission checks remain authoritative.

Client navigation: Dashboard/New Order/Order History plus external advertising platform. Employee: Dashboard/Orders. Admin: Dashboard/Services/Coupons/Packages/Orders/Users/COD Payments/Contact Submissions. Initial/name/role account menus include logout. No notification center, breadcrumbs or desktop collapsed-sidebar mode found. Mobile uses translated drawers/backdrops and open/close controls.

[client/src/layouts/DashboardLayout.jsx:1](../../client/src/layouts/DashboardLayout.jsx#L1); [client/src/layouts/AdminLayout.jsx:1](../../client/src/layouts/AdminLayout.jsx#L1); [client/src/components/ProtectedRoute.jsx:1](../../client/src/components/ProtectedRoute.jsx#L1); [client/src/components/AdminRoute.jsx:1](../../client/src/components/AdminRoute.jsx#L1); [client/src/components/OrderStaffRoute.jsx:1](../../client/src/components/OrderStaffRoute.jsx#L1)

## All routes

| Route | Component | Access | Source |
| --- | --- | --- | --- |
| `/` | Home | Public | [client/src/pages/Home.jsx:1](../../client/src/pages/Home.jsx#L1) |
| `/about` | About | Public | [client/src/pages/About.jsx:1](../../client/src/pages/About.jsx#L1) |
| `/services` | Services | Public | [client/src/pages/Services.jsx:1](../../client/src/pages/Services.jsx#L1) |
| `/contact` | Contact | Public | [client/src/pages/Contact.jsx:1](../../client/src/pages/Contact.jsx#L1) |
| `/privacy-policy` | PrivacyPolicy | Public | [client/src/pages/legal/PrivacyPolicy.jsx:1](../../client/src/pages/legal/PrivacyPolicy.jsx#L1) |
| `/privacy` | PrivacyPolicy | Public | [client/src/pages/legal/PrivacyPolicy.jsx:1](../../client/src/pages/legal/PrivacyPolicy.jsx#L1) |
| `/terms-conditions` | TermsConditions | Public | [client/src/pages/legal/TermsConditions.jsx:1](../../client/src/pages/legal/TermsConditions.jsx#L1) |
| `/terms` | TermsConditions | Public | [client/src/pages/legal/TermsConditions.jsx:1](../../client/src/pages/legal/TermsConditions.jsx#L1) |
| `/refund-cancellation` | RefundCancellation | Public | [client/src/pages/legal/RefundCancellation.jsx:1](../../client/src/pages/legal/RefundCancellation.jsx#L1) |
| `/login` | Login | Public | [client/src/pages/Login.jsx:1](../../client/src/pages/Login.jsx#L1) |
| `/dashboard` | Dashboard | Authenticated; client-intended | [client/src/pages/Dashboard.jsx:1](../../client/src/pages/Dashboard.jsx#L1) |
| `/dashboard/new-order` | NewOrder | Authenticated; client-intended | [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1) |
| `/dashboard/orders` | OrderHistory | Authenticated; client-intended | [client/src/pages/OrderHistory.jsx:1](../../client/src/pages/OrderHistory.jsx#L1) |
| `/dashboard/orders/:id` | OrderDetails | Authenticated; client-intended | [client/src/pages/OrderDetails.jsx:1](../../client/src/pages/OrderDetails.jsx#L1) |
| `/staff` | EmployeeDashboard | Admin/Employee | [client/src/pages/EmployeeDashboard.jsx:1](../../client/src/pages/EmployeeDashboard.jsx#L1) |
| `/staff/orders` | AdminOrders | Admin/Employee | [client/src/pages/admin/AdminOrders.jsx:1](../../client/src/pages/admin/AdminOrders.jsx#L1) |
| `/staff/orders/:id` | AdminOrderDetails | Admin/Employee | [client/src/pages/admin/AdminOrderDetails.jsx:1](../../client/src/pages/admin/AdminOrderDetails.jsx#L1) |
| `/admin` | AdminDashboard | Admin | [client/src/pages/admin/AdminDashboard.jsx:1](../../client/src/pages/admin/AdminDashboard.jsx#L1) |
| `/admin/services` | AdminServices | Admin | [client/src/pages/admin/AdminServices.jsx:1](../../client/src/pages/admin/AdminServices.jsx#L1) |
| `/admin/coupons` | AdminCoupons | Admin | [client/src/pages/admin/AdminCoupons.jsx:1](../../client/src/pages/admin/AdminCoupons.jsx#L1) |
| `/admin/packages` | AdminPackages | Admin | [client/src/pages/admin/AdminPackages.jsx:1](../../client/src/pages/admin/AdminPackages.jsx#L1) |
| `/admin/services/new` | AdminCreateService | Admin | [client/src/pages/admin/AdminCreateService.jsx:1](../../client/src/pages/admin/AdminCreateService.jsx#L1) |
| `/admin/services/:id/edit` | AdminEditService | Admin | [client/src/pages/admin/AdminEditService.jsx:1](../../client/src/pages/admin/AdminEditService.jsx#L1) |
| `/admin/orders` | AdminOrders | Admin | [client/src/pages/admin/AdminOrders.jsx:1](../../client/src/pages/admin/AdminOrders.jsx#L1) |
| `/admin/orders/:id` | AdminOrderDetails | Admin | [client/src/pages/admin/AdminOrderDetails.jsx:1](../../client/src/pages/admin/AdminOrderDetails.jsx#L1) |
| `/admin/users` | AdminUsers | Admin | [client/src/pages/admin/AdminUsers.jsx:1](../../client/src/pages/admin/AdminUsers.jsx#L1) |
| `/admin/users/new` | AdminCreateUser | Admin | [client/src/pages/admin/AdminCreateUser.jsx:1](../../client/src/pages/admin/AdminCreateUser.jsx#L1) |
| `/admin/users/:id` | AdminUserDetails | Admin | [client/src/pages/admin/AdminUserDetails.jsx:1](../../client/src/pages/admin/AdminUserDetails.jsx#L1) |
| `/admin/cod` | CodManagement | Admin | [client/src/pages/admin/CodManagement.jsx:1](../../client/src/pages/admin/CodManagement.jsx#L1) |
| `/admin/contact-submissions` | AdminContactSubmissions | Admin | [client/src/pages/admin/AdminContactSubmissions.jsx:1](../../client/src/pages/admin/AdminContactSubmissions.jsx#L1) |
| `*` | Navigate | Public | [client/src/App.jsx:142](../../client/src/App.jsx#L142) |

30 named routes including policy aliases, plus wildcard redirect to /. 26 distinct page components. Staff and admin reuse two operational pages.

## Home

Routes: `/`. [client/src/pages/Home.jsx:1](../../client/src/pages/Home.jsx#L1)

**Purpose:** Public introduction.

**Structure/components:** Centered hero, disciplines, service rows, process and CTA; HeroSection/IntroSection/ServicesSection/HowItWorksSection/FinalCTA.

**Actions/interactions:** Services/contact/client links and reveal/parallax motion.

**Responsive implementation:** Fluid hero and stacked sections/adaptive grids. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `HeroSection` (../components/public/home/HeroSection); `IntroSection` (../components/public/home/IntroSection); `ServicesSection` (../components/public/home/ServicesSection); `HowItWorksSection` (../components/public/home/HowItWorksSection); `FinalCTA` (../components/public/home/FinalCTA).

## About

Routes: `/about`. [client/src/pages/About.jsx:1](../../client/src/pages/About.jsx#L1)

**Purpose:** Agency positioning.

**Structure/components:** Hero/story/impact/ecosystem/process/CTA sections.

**Actions/interactions:** Work/team links; impact metrics are unverified hard-coded copy.

**Responsive implementation:** Story/stats columns collapse. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `AboutHero` (../components/public/about/AboutHero); `AboutStory` (../components/public/about/AboutStory); `AboutImpact` (../components/public/about/AboutImpact); `AboutEcosystem` (../components/public/about/AboutEcosystem); `AboutProcess` (../components/public/about/AboutProcess); `AboutCTA` (../components/public/about/AboutCTA).

## Services

Routes: `/services`. [client/src/pages/Services.jsx:1](../../client/src/pages/Services.jsx#L1)

**Purpose:** Public catalog.

**Structure/components:** Hero, service navigation and active service rows, process/CTA.

**Actions/interactions:** GET public catalog, anchor navigation, options/prices; Configure goes to login, retry/empty states. No operative category-filter dashboard.

**Responsive implementation:** Rows adapt; horizontal navigation needs overflow check. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `serviceService` (../services/serviceService); `ServicesHero` (../components/public/services/ServicesHero); `ServicesCTA` (../components/public/services/ServicesCTA); `Section` (../components/public/Section); `Reveal` (../components/public/Reveal); `Stagger, { StaggerItem }` (../components/public/Stagger); `HeadingCursor` (../components/public/HeadingCursor); `{ formatStartingPrice, getServiceStartingPrice, }` (../components/public/services/servicePricing).

## Contact

Routes: `/contact`. [client/src/pages/Contact.jsx:1](../../client/src/pages/Contact.jsx#L1)

**Purpose:** Enquiry.

**Structure/components:** Hero/direct contact strip, ContactInfo and ContactForm.

**Actions/interactions:** Name/email/phone/company/service/message, validation, loading lock, store submission, success/reset; tel/mail links.

**Responsive implementation:** Two-column intro/form stacks; check contact-form anchor IDs. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `ContactHero` (../components/public/contact/ContactHero); `ContactInfo` (../components/public/contact/ContactInfo); `ContactForm` (../components/public/contact/ContactForm); `Section` (../components/public/Section).

## PrivacyPolicy

Routes: `/privacy-policy`, `/privacy`. [client/src/pages/legal/PrivacyPolicy.jsx:1](../../client/src/pages/legal/PrivacyPolicy.jsx#L1)

**Purpose:** Privacy information.

**Structure/components:** Shared LegalLayout/Hero/Section/LastUpdated and long-form copy.

**Actions/interactions:** Policy/internal links; no privacy-management settings.

**Responsive implementation:** Constrained readable prose, scaled headings. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `LegalHero` (../../components/public/legal/LegalHero); `LegalLayout` (../../components/public/legal/LegalLayout); `LegalSection` (../../components/public/legal/LegalSection).

## TermsConditions

Routes: `/terms-conditions`, `/terms`. [client/src/pages/legal/TermsConditions.jsx:1](../../client/src/pages/legal/TermsConditions.jsx#L1)

**Purpose:** Terms information.

**Structure/components:** Shared legal structure and static sections.

**Actions/interactions:** Policy links; owner legal review required.

**Responsive implementation:** Constrained prose and responsive headings. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `LegalHero` (../../components/public/legal/LegalHero); `LegalLayout` (../../components/public/legal/LegalLayout); `LegalSection` (../../components/public/legal/LegalSection).

## RefundCancellation

Routes: `/refund-cancellation`. [client/src/pages/legal/RefundCancellation.jsx:1](../../client/src/pages/legal/RefundCancellation.jsx#L1)

**Purpose:** Policy information.

**Structure/components:** Shared legal document structure.

**Actions/interactions:** Static terms; no refund request or payment refund operation.

**Responsive implementation:** PWA fallback coverage requires separate verification. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `LegalHero` (../../components/public/legal/LegalHero); `LegalLayout` (../../components/public/legal/LegalLayout); `LegalSection` (../../components/public/legal/LegalSection).

## Login

Routes: `/login`. [client/src/pages/Login.jsx:1](../../client/src/pages/Login.jsx#L1)

**Purpose:** Authenticate existing account.

**Structure/components:** Split black promotional panel and white login form.

**Actions/interactions:** Email/username/password, visibility toggle, submit lock/errors, role redirect. No signup/recovery flow.

**Responsive implementation:** Left panel hidden below lg; short-height/keyboard form fit unverified. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `{ useAuth }` (../context/authSessionContext).

## Dashboard

Routes: `/dashboard`. [client/src/pages/Dashboard.jsx:1](../../client/src/pages/Dashboard.jsx#L1)

**Purpose:** Client overview.

**Structure/components:** DashboardLayout, metrics/recent orders, AdCreditWallet and payment PIN dialog.

**Actions/interactions:** New order/order links, credit balance/history, PIN verification.

**Responsive implementation:** Metric/card grids collapse; ledger overflow needs check. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `AdCreditWallet` (../components/AdCreditWallet); `useOrderStatusRefresh` (../hooks/useOrderStatusRefresh); `useAsyncResource` (../hooks/useAsyncResource); `useCollectionPaymentRefresh` (../hooks/useCollectionPaymentRefresh); `SharedOrderStatusBadge` (../components/OrderStatusBadge); `PaymentStatusBadge` (../components/PaymentStatusBadge); `PaymentPinDialog` (../components/PaymentPinDialog); `{ useAuth }` (../context/authSessionContext); `orderService` (../services/orderService); `{ canUseOrderPaymentPin }` (../utils/paymentPin).

## NewOrder

Routes: `/dashboard/new-order`. [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1)

**Purpose:** Configure and purchase.

**Structure/components:** Custom/package entry, dynamic fields/options/repeatable groups, pricing/payment summaries and dialogs.

**Actions/interactions:** Quantities/access, package preview, quotes, five coupons, credit, drafts/repeat, idempotent checkout, Razorpay/COD/cheque/month-end.

**Responsive implementation:** Complex grids collapse; labels/selections/keyboard and long forms need live check. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `{ cleanInactiveOrderFields }` (../utils/orderItemState); `{ formatDraftDate, getDraftLabel }` (../utils/draftLabels); `OrderSuccess` (../components/OrderSuccess); `AdCreditCheckout` (../components/AdCreditCheckout); `adCreditService` (../services/adCreditService); `orderService` (../services/orderService); `draftService` (../services/draftService); `serviceService` (../services/serviceService); `packageService` (../services/packageService); `paymentService` (../services/paymentService); `CustomSelect` (../components/CustomSelect); `OrderActionSection` (../components/OrderActionSection).

## OrderHistory

Routes: `/dashboard/orders`. [client/src/pages/OrderHistory.jsx:1](../../client/src/pages/OrderHistory.jsx#L1)

**Purpose:** Own orders.

**Structure/components:** Search/status filters, ActiveFilters, desktop table/mobile cards, Show More and empty/error states.

**Actions/interactions:** Open own order, filter/reset/reveal more.

**Responsive implementation:** Alternate mobile cards; no general server pagination implied. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useOrderStatusRefresh` (../hooks/useOrderStatusRefresh); `useAsyncResource` (../hooks/useAsyncResource); `useCollectionPaymentRefresh` (../hooks/useCollectionPaymentRefresh); `PaymentPinDialog` (../components/PaymentPinDialog); `{ useAuth }` (../context/authSessionContext); `{ canEnterPaymentPin, canUseOrderPaymentPin }` (../utils/paymentPin); `PaymentStatusBadge` (../components/PaymentStatusBadge); `StatusBadge` (../components/OrderStatusBadge); `OrderItemsOverview` (../components/OrderItemsOverview); `OrderResourceAction` (../components/OrderResourceAction); `{ hasProjectDetails, validResourceUrl }` (../utils/orderResources); `orderService` (../services/orderService).

## OrderDetails

Routes: `/dashboard/orders/:id`. [client/src/pages/OrderDetails.jsx:1](../../client/src/pages/OrderDetails.jsx#L1)

**Purpose:** Client order record.

**Structure/components:** Items, payment breakdown, progress/delivery/resource/credit and PIN/retry components.

**Actions/interactions:** Read snapshots/history, invoice/delivery links, retry online, verify PIN; no staff edits.

**Responsive implementation:** Stacked/accordion sections; long links require check. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useOrderStatusRefresh` (../hooks/useOrderStatusRefresh); `PaymentStatusBadge` (../components/PaymentStatusBadge); `ClientPaymentPinSection` (../components/ClientPaymentPinSection); `{ useAuth }` (../context/authSessionContext); `StatusBadge` (../components/OrderStatusBadge); `{ hasProjectDetails }` (../utils/orderResources); `useAsyncResource` (../hooks/useAsyncResource); `useCollectionPaymentRefresh` (../hooks/useCollectionPaymentRefresh); `orderService` (../services/orderService); `OrderItemsOverview` (../components/OrderItemsOverview); `RetryOnlinePayment` (../components/RetryOnlinePayment); `AdCreditBreakdown` (../components/AdCreditBreakdown).

## EmployeeDashboard

Routes: `/staff`. [client/src/pages/EmployeeDashboard.jsx:1](../../client/src/pages/EmployeeDashboard.jsx#L1)

**Purpose:** Operational overview.

**Structure/components:** AdminLayout employee menu, metrics/recent orders, AssignedPaymentPins.

**Actions/interactions:** Open staff orders and assigned active collection PINs.

**Responsive implementation:** Adaptive cards; not evidence of per-assignee order restriction. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useOrderStatusRefresh` (../hooks/useOrderStatusRefresh); `adminOrderService` (../services/adminOrderService); `AssignedPaymentPins` (../components/AssignedPaymentPins); `PaymentStatusBadge` (../components/PaymentStatusBadge); `useAsyncResource` (../hooks/useAsyncResource); `useCollectionPaymentRefresh` (../hooks/useCollectionPaymentRefresh).

## AdminDashboard

Routes: `/admin`. [client/src/pages/admin/AdminDashboard.jsx:1](../../client/src/pages/admin/AdminDashboard.jsx#L1)

**Purpose:** Admin overview.

**Structure/components:** AdminLayout, metric cards/recent orders/management shortcuts and request feedback.

**Actions/interactions:** Refresh/open orders/modules.

**Responsive implementation:** Responsive grids; mobile RecentOrderCard display collision risk. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useOrderStatusRefresh` (../../hooks/useOrderStatusRefresh); `useAsyncResource` (../../hooks/useAsyncResource); `useCollectionPaymentRefresh` (../../hooks/useCollectionPaymentRefresh); `StatusBadge` (../../components/OrderStatusBadge); `adminOrderService` (../../services/adminOrderService); `adminUserService` (../../services/adminUserService).

## AdminOrders

Routes: `/staff/orders`, `/admin/orders`. [client/src/pages/admin/AdminOrders.jsx:1](../../client/src/pages/admin/AdminOrders.jsx#L1)

**Purpose:** Shared operational list.

**Structure/components:** Role-aware search/filter toolbar, ActiveFilters, table/mobile cards and status/action groups.

**Actions/interactions:** Open role-specific details; admin archive/restore/archived filters.

**Responsive implementation:** Mobile cards/desktop tables and wrapping actions. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useOrderStatusRefresh` (../../hooks/useOrderStatusRefresh); `OrderArchiveAction` (../../components/OrderArchiveAction); `useAsyncResource` (../../hooks/useAsyncResource); `ActiveFilters` (../../components/ActiveFilters); `PaymentStatusBadge` (../../components/PaymentStatusBadge); `StatusBadge` (../../components/OrderStatusBadge); `adminOrderService` (../../services/adminOrderService); `CustomSelect` (../../components/CustomSelect); `OrderPaymentPinActions` (../../components/OrderPaymentPinActions); `{ useAuth }` (../../context/authSessionContext).

## AdminOrderDetails

Routes: `/staff/orders/:id`, `/admin/orders/:id`. [client/src/pages/admin/AdminOrderDetails.jsx:1](../../client/src/pages/admin/AdminOrderDetails.jsx#L1)

**Purpose:** Shared fulfillment workspace.

**Structure/components:** Summary/items, OrderActionSection, progress/deliverables, payment/PIN, invoice/delivery and OrderAdCredit.

**Actions/interactions:** Staff status/payment/fulfillment/invoice URL/credits; admin also notes/PIN generation/archive.

**Responsive implementation:** Mobile accordions/desktop expanded sections, adaptive native dialogs. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `OrderPaymentBreakdown` (../../components/OrderPaymentBreakdown); `{ notifyOrderStatusChange }` (../../hooks/useOrderStatusRefresh); `ConfirmDialog` (../../components/ConfirmDialog); `OrderArchiveAction` (../../components/OrderArchiveAction); `useAsyncResource` (../../hooks/useAsyncResource); `PaymentStatusBadge` (../../components/PaymentStatusBadge); `StatusBadge` (../../components/OrderStatusBadge); `adminOrderService` (../../services/adminOrderService); `codService` (../../services/codService); `CustomSelect` (../../components/CustomSelect); `usePinAssignment` (../../hooks/usePinAssignment); `PinEmployeeSelect` (../../components/PinEmployeeSelect); `OrderPaymentPinActions` (../../components/OrderPaymentPinActions); `{ canViewOrderPaymentPin, mergeOrderPaymentRefresh }` (../../utils/paymentPin); `{ useAuth }` (../../context/authSessionContext); `OrderItemsOverview` (../../components/OrderItemsOverview); `OrderAdCredit` (../../components/OrderAdCredit).

## AdminUsers

Routes: `/admin/users`. [client/src/pages/admin/AdminUsers.jsx:1](../../client/src/pages/admin/AdminUsers.jsx#L1)

**Purpose:** Accounts including clients/employees.

**Structure/components:** Search/role/status filters, rows/cards, RoleBadge, confirmations.

**Actions/interactions:** Create/open/activate/deactivate/delete eligible non-admin; Show More.

**Responsive implementation:** Responsive table/cards and filters. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `{ initialUserListState, userListReducer }` (../../utils/userListState); `useAsyncResource` (../../hooks/useAsyncResource); `ActiveFilters` (../../components/ActiveFilters); `RoleBadge` (../../components/RoleBadge); `adminUserService` (../../services/adminUserService); `CustomSelect` (../../components/CustomSelect); `ConfirmDialog` (../../components/ConfirmDialog).

## AdminCreateUser

Routes: `/admin/users/new`. [client/src/pages/admin/AdminCreateUser.jsx:1](../../client/src/pages/admin/AdminCreateUser.jsx#L1)

**Purpose:** Managed account creation.

**Structure/components:** Identity/credentials/role form and client access settings.

**Actions/interactions:** Validate/create; no invitation email established.

**Responsive implementation:** Collapsing form grids/helper/error text. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `ServiceAccessEditor` (../../components/ServiceAccessEditor); `{ defaultServiceAccess }` (../../utils/serviceAccess); `FormFeedback` (../../components/FormFeedback); `adminUserService` (../../services/adminUserService); `CustomSelect` (../../components/CustomSelect).

## AdminUserDetails

Routes: `/admin/users/:id`. [client/src/pages/admin/AdminUserDetails.jsx:1](../../client/src/pages/admin/AdminUserDetails.jsx#L1)

**Purpose:** Account controls.

**Structure/components:** Account summary/client orders, ClientServiceAccessPanel/ServiceAccessEditor, month-end and password controls.

**Actions/interactions:** Change availability/eligibility/reset password/view client orders as applicable.

**Responsive implementation:** Cards and form layouts stack. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useAsyncResource` (../../hooks/useAsyncResource); `ClientServiceAccessPanel` (../../components/ClientServiceAccessPanel); `OrderStatusBadge` (../../components/OrderStatusBadge); `RoleBadge` (../../components/RoleBadge); `adminUserService` (../../services/adminUserService).

## AdminServices

Routes: `/admin/services`. [client/src/pages/admin/AdminServices.jsx:1](../../client/src/pages/admin/AdminServices.jsx#L1)

**Purpose:** Catalog administration.

**Structure/components:** Service rows/cards and activation/edit/create controls.

**Actions/interactions:** Edit/toggle active. Create buttons disabled though direct route/API exist; no delete endpoint.

**Responsive implementation:** Mobile cards and desktop rows. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useAsyncResource` (../../hooks/useAsyncResource); `ActiveFilters` (../../components/ActiveFilters); `serviceService` (../../services/serviceService); `ConfirmDialog` (../../components/ConfirmDialog); `CustomSelect` (../../components/CustomSelect).

## AdminCreateService

Routes: `/admin/services/new`. [client/src/pages/admin/AdminCreateService.jsx:1](../../client/src/pages/admin/AdminCreateService.jsx#L1)

**Purpose:** Configurable service creation.

**Structure/components:** Large sectioned editor, ServiceTemplatePicker, pricing/options/fields/repeatable groups/progress.

**Actions/interactions:** Template/configure/reorder/validate/save; direct route exists.

**Responsive implementation:** Complex responsive field grids; keyboard/overflow check needed. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `ServiceTemplatePicker` (../../components/ServiceTemplatePicker); `FormFeedback` (../../components/FormFeedback); `CustomSelect` (../../components/CustomSelect); `serviceService` (../../services/serviceService).

## AdminEditService

Routes: `/admin/services/:id/edit`. [client/src/pages/admin/AdminEditService.jsx:1](../../client/src/pages/admin/AdminEditService.jsx#L1)

**Purpose:** Configurable service editing.

**Structure/components:** Loaded configuration, pricing/fields/progress/local form helpers.

**Actions/interactions:** Update definition/activity/visibility; existing orders retain snapshots.

**Responsive implementation:** Long-form behavior needs mobile/keyboard check. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `{ buildServiceEditPayload }` (../../utils/serviceEditPayload); `FormFeedback` (../../components/FormFeedback); `CustomSelect` (../../components/CustomSelect); `serviceService` (../../services/serviceService).

## AdminCoupons

Routes: `/admin/coupons`. [client/src/pages/admin/AdminCoupons.jsx:1](../../client/src/pages/admin/AdminCoupons.jsx#L1)

**Purpose:** Discount administration.

**Structure/components:** Inline configuration, scope/discount forms, list/badges/usage views and confirmations.

**Actions/interactions:** Create all/service/options coupons, toggle/delete/inspect usage.

**Responsive implementation:** Forms/cards and table regions adapt. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useAsyncResource` (../../hooks/useAsyncResource); `ConfirmDialog` (../../components/ConfirmDialog); `ActiveFilters` (../../components/ActiveFilters); `FormFeedback` (../../components/FormFeedback); `CustomSelect` (../../components/CustomSelect); `couponService` (../../services/couponService).

## AdminPackages

Routes: `/admin/packages`. [client/src/pages/admin/AdminPackages.jsx:1](../../client/src/pages/admin/AdminPackages.jsx#L1)

**Purpose:** Package administration.

**Structure/components:** List and create/edit dialogs, PackageServiceConfiguration, price/client visibility controls.

**Actions/interactions:** Fixed/calculated prices, quantities/defaults, all/selected clients, preview/toggle/delete.

**Responsive implementation:** Scrollable dialogs/collapsing grids. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `packageService` (../../services/packageService); `serviceService` (../../services/serviceService); `CustomSelect` (../../components/CustomSelect); `ConfirmDialog` (../../components/ConfirmDialog); `PackageServiceConfiguration` (../../components/PackageServiceConfiguration).

## CodManagement

Routes: `/admin/cod`. [client/src/pages/admin/CodManagement.jsx:1](../../client/src/pages/admin/CodManagement.jsx#L1)

**Purpose:** Collection administration.

**Structure/components:** Unpaid COD/cheque orders, search/filters, assigned employee/PIN actions.

**Actions/interactions:** Generate/disable PIN, choose active employee, copy/inspect. Client verifies PIN.

**Responsive implementation:** Rows/mobile cards and dialogs. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `useAsyncResource` (../../hooks/useAsyncResource); `PaymentStatusBadge` (../../components/PaymentStatusBadge); `codService` (../../services/codService); `CustomSelect` (../../components/CustomSelect); `usePinAssignment` (../../hooks/usePinAssignment); `PinEmployeeSelect` (../../components/PinEmployeeSelect); `OrderPaymentPinActions` (../../components/OrderPaymentPinActions); `{ getCurrentGeneratedPin }` (../../utils/paymentPin); `{ useAuth }` (../../context/authSessionContext).

## AdminContactSubmissions

Routes: `/admin/contact-submissions`. [client/src/pages/admin/AdminContactSubmissions.jsx:1](../../client/src/pages/admin/AdminContactSubmissions.jsx#L1)

**Purpose:** Enquiry inbox.

**Structure/components:** Search/filter list, detail/status view, deletion confirmation.

**Actions/interactions:** Read/update status/delete; no outbound email integration established.

**Responsive implementation:** Adaptive list/detail cards and form controls. Source evidence only; rendered behavior requires browser verification.

Local dependencies: `FormFeedback` (../../components/FormFeedback); `Modal` (../../components/Modal); `ConfirmDialog` (../../components/ConfirmDialog); `CustomSelect` (../../components/CustomSelect); `contactSubmissionService` (../../services/contactSubmissionService).

## Embedded, absent or incomplete modules

Clients/employees are managed through Users. Pricing is in service/package editors. Payments, invoice links, deliverables and credits are embedded in order/overview components. No standalone profile/settings/notifications/invoices/credits/refunds modules exist. No public signup/recovery or binary upload implementation found. Service creation is present but entry buttons are disabled. Assigned PINs are employee-specific; staff order lists are not assignee-filtered. Display aliases are not proof of additional schema workflows. See [03](03-existing-features.md).
