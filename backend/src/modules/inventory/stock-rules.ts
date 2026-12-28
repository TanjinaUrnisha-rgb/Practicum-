function isNonnegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export const inventoryActions = ["receive", "remove", "correct"] as const;

export type InventoryAction = (typeof inventoryActions)[number];
export type InventoryMovementType = "receipt" | "removal" | "correction";
export interface InventoryMutationInput {
  action: InventoryAction;
  quantity: number;
  reason: string;
}
export interface InventoryStockChange {
  action: InventoryAction;
  movementType: InventoryMovementType;
  quantityDelta: number;
  quantityAfter: number;
}

export class InventoryConflictError extends Error {
  constructor() {
    super("Inventory stock cannot be changed to the requested quantity");
    this.name = "InventoryConflictError";
  }
}
export function calculateInventoryChange(
  stockQuantity: unknown,
  reservedQuantity: unknown,
  input: InventoryMutationInput,
): InventoryStockChange {
  if (
    !isNonnegativeSafeInteger(stockQuantity) ||
    !isNonnegativeSafeInteger(reservedQuantity) ||
    reservedQuantity > stockQuantity
  ) {
    throw new InventoryConflictError();
  }
  const current = stockQuantity;
  const quantityDelta =
    input.action === "receive"
      ? input.quantity
      : input.action === "remove"
        ? -input.quantity
        : input.quantity - current;
  const quantityAfter = current + quantityDelta;
  if (
    !Number.isSafeInteger(quantityAfter) ||
    quantityAfter < reservedQuantity ||
    quantityAfter < 0
  ) {
    throw new InventoryConflictError();
  }
  return {
    action: input.action,
    movementType:
      input.action === "receive"
        ? "receipt"
        : input.action === "remove"
          ? "removal"
          : "correction",
    quantityDelta,
    quantityAfter,
  };
}
