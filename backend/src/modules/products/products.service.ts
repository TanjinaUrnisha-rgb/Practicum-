import { z } from "zod";
import type {
  Actor,
  Product,
  Store,
  Transaction,
} from "../../shared/domain.js";
import {
  base,
  changed,
  fail,
  get,
  idSchema,
  money,
  note,
  quantity,
  revision,
  text,
} from "../../shared/values.js";
import { createOperations } from "../../shared/run-mutation.js";
import { normalizeProductName, normalizeSku } from "./product-rules.js";
export const productInput = z
  .object({
    name: text,
    sku: text,
    barcode: z.string().trim().max(80).optional(),
    description: note,
    categoryId: idSchema.nullable().default(null),
    baseUnit: text.default("piece"),
    status: z.enum(["draft", "active", "inactive"]).default("active"),
    salePriceMinor: money,
    reorderPoint: quantity.default(0),
    targetStock: quantity.default(0),
    preferredSupplierId: idSchema.nullable().default(null),
  })
  .strict();
export async function validateProduct(
  tx: Transaction,
  input: z.infer<typeof productInput>,
  id?: string,
) {
  const sku = normalizeSku(input.sku);
  const barcode = input.barcode?.trim() || undefined;
  if (input.targetStock < input.reorderPoint)
    fail(
      "Target stock must be at least the reorder point.",
      "VALIDATION_ERROR",
      400,
    );
  if (
    (await tx.list("products")).some(
      (p) =>
        p.id !== id && (p.sku === sku || (barcode && p.barcode === barcode)),
    )
  )
    fail("SKU or barcode already exists.", "DUPLICATE");
  if (input.categoryId) await get(tx, "categories", input.categoryId);
  if (
    input.preferredSupplierId &&
    (await get(tx, "parties", input.preferredSupplierId)).kind !== "supplier"
  )
    fail("Preferred supplier must be a supplier.");
  return { ...input, name: normalizeProductName(input.name), sku, barcode };
}
export function createProducts(store: Store) {
  const mutate = createOperations(store);
  return {
    product(
      actor: Actor,
      requestId: string,
      input: unknown,
      id?: string,
      expectedRevision = 0,
    ) {
      const data = productInput.parse(input);
      return mutate(
        actor,
        "product.save",
        requestId,
        { data, id, expectedRevision },
        "manager",
        async (tx) => {
          const normalized = await validateProduct(tx, data, id);
          let product: Product;
          if (id) {
            const before = await get(tx, "products", id);
            revision(before, expectedRevision);
            if (before.stockRevision > 0 && before.baseUnit !== data.baseUnit)
              fail("The base unit cannot change after stock activity.");
            product = changed({ ...before, ...normalized });
          } else
            product = {
              ...base(),
              ...normalized,
              stockQuantity: 0,
              reservedQuantity: 0,
              stockValueMinor: 0,
              stockRevision: 0,
              imageIds: [],
            };
          await tx.put("products", product);
          return product;
        },
      );
    },
  };
}
