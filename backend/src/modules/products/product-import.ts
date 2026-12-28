import { z } from "zod";
import type { Actor, Product, Store } from "../../shared/domain.js";
import { base } from "../../shared/values.js";
import { createOperations } from "../../shared/run-mutation.js";
import { normalizeSku } from "./product-rules.js";
import { productInput, validateProduct } from "./products.service.js";
export function createProductImport(store: Store) {
  const mutate = createOperations(store);
  return {
    async previewImport(input: unknown) {
      const rows = z.array(productInput).min(1).max(500).parse(input);
      const seen = new Set<string>();
      return store.transaction(async (tx) => {
        const existing = await tx.list("products");
        const results = [];
        const barcodes = new Set<string>();
        for (const [index, row] of rows.entries()) {
          const errors: string[] = [];
          const sku = normalizeSku(row.sku);
          if (seen.has(sku) || existing.some((p) => p.sku === sku))
            errors.push("SKU already exists or is repeated in this file");
          seen.add(sku);
          if (
            row.barcode &&
            (barcodes.has(row.barcode) ||
              existing.some((p) => p.barcode === row.barcode))
          )
            errors.push("Barcode already exists or is repeated");
          if (row.barcode) barcodes.add(row.barcode);
          if (row.categoryId && !(await tx.get("categories", row.categoryId)))
            errors.push("Category not found");
          if (row.targetStock < row.reorderPoint)
            errors.push("Target below reorder point");
          results.push({ row: index + 1, data: { ...row, sku }, errors });
        }
        return results;
      });
    },
    importProducts(actor: Actor, requestId: string, input: unknown) {
      const rows = z.array(productInput).min(1).max(500).parse(input);
      return mutate(
        actor,
        "products.import",
        requestId,
        rows,
        "admin",
        async (tx) => {
          const ids: string[] = [];
          for (const row of rows) {
            const data = await validateProduct(tx, row);
            const product: Product = {
              ...base(),
              ...data,
              stockQuantity: 0,
              reservedQuantity: 0,
              stockValueMinor: 0,
              stockRevision: 0,
              imageIds: [],
            };
            await tx.put("products", product);
            ids.push(product.id);
          }
          return { ids, count: ids.length };
        },
      );
    },
  };
}
