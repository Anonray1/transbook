const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });

/** Formats an amount as Nigerian Naira, e.g. 25000 → "₦25,000". */
export function formatNaira(amount: number) {
  return naira.format(amount || 0);
}
