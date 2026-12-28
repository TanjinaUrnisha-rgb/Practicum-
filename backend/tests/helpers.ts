import { randomUUID } from "node:crypto";
import { createMemoryStore } from "../src/infrastructure/database/memory-store.js";
import { seedSettings } from "../src/app/seed.js";
import { base, allocate, lineAmounts } from "../src/shared/values.js";
import { createProducts } from "../src/modules/products/products.service.js";
import { createProductImport } from "../src/modules/products/product-import.js";
import { createParties } from "../src/modules/parties/parties.service.js";
import { createDocuments } from "../src/modules/documents/documents.service.js";
import { createReports } from "../src/modules/reports/reports.service.js";
import type { Document, Store, User } from "../src/shared/domain.js";
export async function fixture(store: Store = createMemoryStore()) {
  await seedSettings(store);
  const admin: User = {
    ...base(),
    name: "Admin",
    email: "admin@example.com",
    passwordHash: "unused",
    credentialVersion: randomUUID(),
    role: "admin",
    status: "active",
  };
  const clerk: User = {
    ...base(),
    name: "Clerk",
    email: "clerk@example.com",
    passwordHash: "unused",
    credentialVersion: randomUUID(),
    role: "clerk",
    status: "active",
  };
  await store.transaction(async (tx) => {
    await tx.put("users", admin);
    await tx.put("users", clerk);
  });
  const masters = { ...createProducts(store), ...createProductImport(store), ...createParties(store) },
    documents = createDocuments(store),
    reports = createReports(store);
  const supplier = await masters.party(admin, randomUUID(), {
    kind: "supplier",
    name: "Supplier",
    code: "SUP",
  });
  const product = await masters.product(admin, randomUUID(), {
    name: "Product",
    sku: "SKU-1",
    baseUnit: "piece",
    salePriceMinor: 200,
    reorderPoint: 5,
    targetStock: 10,
  });
  const save = (input: unknown, actor = admin) =>
    documents.save(actor, randomUUID(), input);
  const action = (doc: Document, name: string, actor = admin) =>
    documents.action(actor, randomUUID(), doc.id, name, doc.revision);
  const stock = () => store.transaction((tx) => tx.get("products", product.id));
  const open = async (units = 10, cost = 100) => {
    let doc = await save({
      kind: "adjustment",
      adjustmentType: "opening",
      notes: "Opening",
      lines: [{ productId: product.id, quantity: units, unitPriceMinor: cost }],
    });
    return action(doc, "post");
  };
  return {
    store,
    admin,
    clerk,
    masters,
    documents,
    reports,
    supplier,
    product,
    save,
    action,
    stock,
    open,
  };
}
