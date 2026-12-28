export class CatalogInputError extends Error {
  constructor(public readonly field: string) {
    super("Invalid catalogue input");
    this.name = "CatalogInputError";
  }
}
function text(
  value: unknown,
  field: string,
  max: number,
  multiline = false,
): string {
  if (typeof value !== "string") throw new CatalogInputError(field);
  const normalized = value.trim();
  const invalid = multiline
    ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/
    : /[\x00-\x1f\x7f]/;
  if (!normalized || normalized.length > max || invalid.test(normalized))
    throw new CatalogInputError(field);
  return normalized;
}
export const normalizeProductName = (v: unknown) => text(v, "name", 180);
export function normalizeSku(v: unknown): string {
  const sku = text(v, "sku", 80).toUpperCase();
  if (!/^[A-Z0-9]+(?:[-_.][A-Z0-9]+)*$/.test(sku))
    throw new CatalogInputError("sku");
  return sku;
}
