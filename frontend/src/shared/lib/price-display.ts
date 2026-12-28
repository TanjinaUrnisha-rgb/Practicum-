/** Provisional display currency BDT. Exact integer minor units; no arithmetic on formatted prices. */
export function formatPriceMinor(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    return null;
  const minor = BigInt(value);
  const whole = new Intl.NumberFormat("en-BD").format(minor / 100n);
  return `৳${whole}.${String(minor % 100n).padStart(2, "0")}`;
}

export function priceToMinor(value: string): number | null {
  const match = /^(?:0|[1-9]\d{0,10})(?:\.\d{1,2})?$/.exec(value.trim());
  if (!match) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}
