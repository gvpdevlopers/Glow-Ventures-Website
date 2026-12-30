// An admin placing an order for a client (pages/admin/AdminNewOrder.jsx). While a client is set,
// the checkout requests carry X-Order-For, and the server runs them as that client
// (server/middleware/orderForClient.js). Only these requests carry it; everything else stays the admin's.
let clientId = null;

export const setOrderFor = (id) => { clientId = id || null; };
export const orderForId = () => clientId;

const CHECKOUT = [
  ["get", /^\/services(\/[a-f\d]{24})?$/i],
  ["get", /^\/packages(\/[a-f\d]{24})?$/i],
  ["get", /^\/orders\/(payment-pricing|ad-credit|latest)$/],
  ["post", /^\/orders\/(quote|coupon-quote)$/],
  ["post", /^\/orders\/?$/],
];

/** True for the checkout requests that run as the client. */
export function isCheckoutRequest(method = "get", url = "") {
  const path = String(url).split("?")[0].replace(/^https?:\/\/[^/]+/, "").replace(/^\/api(?=\/)/, "");
  return CHECKOUT.some(([verb, pattern]) => verb === method.toLowerCase() && pattern.test(path));
}
