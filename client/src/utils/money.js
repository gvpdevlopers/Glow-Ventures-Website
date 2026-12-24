/** Rupee amounts as the dashboards show them: "₹1,20,000", or "₹1,250.50" when there are paise. */
export const formatRupees = (value) => `\u20b9${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
