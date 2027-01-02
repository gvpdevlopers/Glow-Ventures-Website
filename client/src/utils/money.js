/** Rupee amounts as the dashboards show them: "₹1,20,000", or "₹1,250.50" when there are paise. */
export const formatRupees = (value) => `\u20b9${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const trim = (value) => value.toFixed(2).replace(/\.?0+$/, "");

/** Big amounts in lakh and crore, for headline figures: "₹4.65L", "₹1.2Cr"; under a lakh, whole rupees ("₹85,000").
    Paise are left to the exact amount shown beside the figure, so a figure is never wider than about 4em. */
export const formatCompactRupees = (value) => {
  const amount = Number(value || 0);
  const size = Math.abs(amount);
  const sign = amount < 0 ? "\u2212" : "";
  if (size >= 1e7) return `${sign}\u20b9${trim(size / 1e7)}Cr`;
  if (size >= 1e5) return `${sign}\u20b9${trim(size / 1e5)}L`;
  return `${sign}${formatRupees(Math.round(size))}`;
};

/** Rounded to the rupee, for figures and totals: "₹1,250". */
export const wholeRupees = (value) => `\u20b9${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
