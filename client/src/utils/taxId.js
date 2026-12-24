// GSTIN and PAN: what a code says about itself. The billing form shows this as
// the client types, so a wrong state or entity type stands out before they send.
// The same patterns as server/modules/hr/billingForm.js.

export const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

// GST state codes.
const STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", 10: "Bihar", 11: "Sikkim",
  12: "Arunachal Pradesh", 13: "Nagaland", 14: "Manipur", 15: "Mizoram", 16: "Tripura", 17: "Meghalaya",
  18: "Assam", 19: "West Bengal", 20: "Jharkhand", 21: "Odisha", 22: "Chhattisgarh", 23: "Madhya Pradesh",
  24: "Gujarat", 25: "Daman & Diu", 26: "Dadra & Nagar Haveli and Daman & Diu", 27: "Maharashtra",
  28: "Andhra Pradesh", 29: "Karnataka", 30: "Goa", 31: "Lakshadweep", 32: "Kerala", 33: "Tamil Nadu",
  34: "Puducherry", 35: "Andaman & Nicobar Islands", 36: "Telangana", 37: "Andhra Pradesh", 38: "Ladakh",
  97: "Other territory", 99: "Centre jurisdiction",
};

// The fourth character of a PAN says who holds it.
const HOLDERS = {
  A: "Association of persons", B: "Body of individuals", C: "Company", F: "Firm or LLP", G: "Government",
  H: "Hindu undivided family", J: "Artificial juridical person", L: "Local authority", P: "Individual", T: "Trust",
};

const CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The check character a GSTIN's first 14 characters call for. */
const checkCharacter = (first14) => {
  let sum = 0;
  for (let index = 0; index < 14; index += 1) {
    const product = CHARACTERS.indexOf(first14[index]) * (index % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARACTERS[(36 - (sum % 36)) % 36];
};

export const normalizeTaxId = (value) => String(value || "").replace(/[\s-]/g, "").toUpperCase();

/**
 * { kind: "GSTIN", state, holder, checks } or { kind: "PAN", holder } for a
 * complete code, otherwise null. `checks` is false when a GSTIN's last
 * character does not match its check digit, which usually means a typo.
 */
export function describeTaxId(value) {
  const code = normalizeTaxId(value);
  if (GSTIN.test(code)) {
    return { kind: "GSTIN", code, state: STATES[code.slice(0, 2)] || null, holder: HOLDERS[code[5]] || null, checks: checkCharacter(code) === code[14] };
  }
  if (PAN.test(code)) return { kind: "PAN", code, holder: HOLDERS[code[3]] || null, checks: true };
  return null;
}
