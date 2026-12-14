let pending;

/** Share concurrent loads; failed attempts can be retried without reloading the page. */
export default function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    let timer;
    const finish = error => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      if (error) { script.remove(); pending = undefined; reject(error); }
      else resolve(window.Razorpay);
    };
    script.onload = () => finish(window.Razorpay ? null : new Error("Payment checkout could not load. Please try again."));
    script.onerror = () => finish(new Error("Payment checkout could not load. Please check your connection and try again."));
    timer = setTimeout(() => finish(new Error("Payment checkout took too long to load. Please try again.")), 15000);
    document.head.append(script);
  });
  return pending;
}
