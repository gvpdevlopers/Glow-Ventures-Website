// Preload on intent: when a link is hovered, focused or touched, start loading the code of the page it
// opens, so the page is ready by the time the click lands. Same imports as App.jsx, so the
// bundler shares the chunks and a second import costs nothing.

const ROUTES = [
  [/^\/hub\/?$/, () => import("../pages/hub/HubHome")],
  [/^\/admin\/?$/, () => import("../pages/admin/AdminDashboard")],
  [/^\/admin\/activity/, () => import("../pages/hub/AdminActivity")],
  [/^\/admin\/modules/, () => import("../pages/hub/AdminModules")],
  [/^\/admin\/cod/, () => import("../pages/admin/CodManagement")],
  [/^\/admin\/coupons/, () => import("../pages/admin/AdminCoupons")],
  [/^\/admin\/packages/, () => import("../pages/admin/AdminPackages")],
  [/^\/admin\/services\/?$/, () => import("../pages/admin/AdminServices")],
  [/^\/admin\/services\/./, () => import("../pages/admin/AdminEditService")],
  [/^\/admin\/contact/, () => import("../pages/admin/AdminContactSubmissions")],
  [/^\/admin\/users\/new/, () => import("../pages/admin/AdminCreateUser")],
  [/^\/admin\/users\/?$/, () => import("../pages/admin/AdminUsers")],
  [/^\/admin\/users\/./, () => import("../pages/admin/AdminUserDetails")],
  [/^\/(admin|staff)\/orders\/?$/, () => import("../pages/admin/AdminOrders")],
  [/^\/(admin|staff)\/orders\/./, () => import("../pages/admin/AdminOrderDetails")],
  [/^\/staff\/?$/, () => import("../pages/EmployeeDashboard")],
  [/^\/dashboard\/?$/, () => import("../pages/Dashboard")],
  [/^\/dashboard\/new-order/, () => import("../pages/NewOrder")],
  [/^\/dashboard\/orders\/?$/, () => import("../pages/OrderHistory")],
  [/^\/dashboard\/orders\/./, () => import("../pages/OrderDetails")],
  [/^\/m\/ranking/, () => import("../modules/ranking/RankingModule")],
  [/^\/m\/cashbook/, () => import("../modules/cashbook/CashbookModule")],
  [/^\/m\/relay/, () => import("../modules/relay/RelayModule")],
  [/^\/m\/ctr/, () => import("../modules/ctr/CtrModule")],
  [/^\/m\/hr/, () => import("../modules/hr/HrModule")],
  [/^\/m\/tasks/, () => import("../modules/tasks/TasksModule")],
];

const started = new Set();

/** Starts loading the code for a path (once). Quietly does nothing for unknown paths. */
export function preloadPath(pathname) {
  const route = ROUTES.find(([pattern]) => pattern.test(pathname));
  if (!route || started.has(route[1])) return;
  started.add(route[1]);
  route[1]().catch(() => started.delete(route[1])); // A failed load is tried again on the next intent.
}

const saveData = () => typeof navigator !== "undefined" && navigator.connection?.saveData === true;

/** Listens for intent on links anywhere in the page. Returns the function that stops it. */
export function watchLinkIntent(root = document) {
  if (saveData()) return () => {};
  const onIntent = (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
    preloadPath(url.pathname);
  };
  const options = { passive: true, capture: true };
  root.addEventListener("pointerover", onIntent, options);
  root.addEventListener("focusin", onIntent, options);
  root.addEventListener("touchstart", onIntent, options);
  return () => {
    root.removeEventListener("pointerover", onIntent, options);
    root.removeEventListener("focusin", onIntent, options);
    root.removeEventListener("touchstart", onIntent, options);
  };
}
