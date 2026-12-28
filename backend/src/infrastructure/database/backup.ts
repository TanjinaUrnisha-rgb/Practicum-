import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { Store, Tables } from "../../shared/domain.js";
import { fail } from "../../shared/values.js";
import { tables as backupTables } from "./tables.js";

export { backupTables };

export async function createBackup(store: Store) {
  return store.transaction(async (tx) => {
    const records: Record<string, unknown[]> = {};
    for (const table of backupTables) records[table] = await tx.list(table);
    return {
      schemaVersion: 1 as const,
      createdAt: new Date().toISOString(),
      records,
    };
  });
}
export async function restoreBackup(store: Store, input: unknown) {
  const backup = z
    .object({
      schemaVersion: z.literal(1),
      createdAt: z.string().datetime(),
      records: z.record(z.array(z.record(z.unknown()))),
    })
    .strict()
    .parse(input);
  for (const table of backupTables) {
    if (!backup.records[table])
      throw new Error("Backup is incomplete: " + table);
    const ids = new Set<string>();
    for (const row of backup.records[table]) {
      if (typeof row.id !== "string" || !row.id || ids.has(row.id))
        throw new Error("Invalid or duplicate backup identity.");
      ids.add(row.id);
    }
  }
  const products = backup.records.products;
  for (const product of products) {
    if (
      ![
        product.stockQuantity,
        product.reservedQuantity,
        product.stockValueMinor,
        product.stockRevision,
      ].every(
        (value) =>
          typeof value === "number" &&
          Number.isSafeInteger(value) &&
          value >= 0,
      ) ||
      Number(product.reservedQuantity) > Number(product.stockQuantity)
    )
      throw new Error("Invalid stock in backup.");
    const movements = backup.records.movements.filter(
      (movement) => movement.productId === product.id,
    );
    if (
      movements.reduce(
        (total, movement) => total + Number(movement.quantityDelta),
        0,
      ) !== product.stockQuantity ||
      movements.reduce(
        (total, movement) => total + Number(movement.valueDeltaMinor),
        0,
      ) !== product.stockValueMinor
    )
      throw new Error("Backup ledger does not reconcile.");
  }
  return store.transaction(async (tx) => {
    for (const table of backupTables) {
      if ((await tx.list(table)).length) {
        fail("Restore requires an empty dedicated database.");
      }
    }

    for (const table of backupTables) {
      for (const row of backup.records[table]) {
        const value = structuredClone(row);
        if (table === "sessions") value.revoked = true;
        if (table === "users") value.credentialVersion = randomUUID();
        // Backups use a versioned record envelope with table-specific fields.
        await tx.put(table, value as unknown as Tables[typeof table]);
      }
    }
    return {
      restored: true,
      counts: Object.fromEntries(
        backupTables.map((t) => [t, backup.records[t].length]),
      ),
    };
  });
}
