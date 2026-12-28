import { z } from "zod";
import { idSchema, money, note, quantity } from "../../shared/values.js";
const kinds = [
  "purchase-order",
  "goods-receipt",
  "sales-order",
  "customer-return",
  "supplier-return",
  "adjustment",
  "stock-count",
  "settlement",
] as const;
const lineInput = z
  .object({
    productId: idSchema,
    quantity,
    unitPriceMinor: money.optional(),
    discountMinor: money.default(0),
    taxBps: z.number().int().min(0).max(10000).optional(),
    rejectedQuantity: quantity.optional(),
  })
  .strict();
export const documentInput = z
  .object({
    kind: z.enum(kinds),
    partyId: idSchema.nullable().default(null),
    sourceId: idSchema.nullable().default(null),
    sourceLineId: idSchema.optional(),
    lines: z.array(lineInput).max(100).default([]),
    notes: note,
    expectedDate: z.string().max(30).optional(),
    reason: z.string().trim().max(200).optional(),
    adjustmentType: z.enum(["opening", "loss", "correction"]).optional(),
    disposition: z.enum(["restock", "discard"]).optional(),
    amountMinor: money.optional(),
    method: z.enum(["cash", "bank", "reference"]).optional(),
    direction: z.enum(["incoming", "outgoing"]).optional(),
    paymentReference: z.string().trim().max(200).optional(),
  })
  .strict();
