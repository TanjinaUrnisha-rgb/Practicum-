import { Schema } from "mongoose";
import type { Table, Tables } from "../../shared/domain.js";

export interface StoredRecord {
  _id: string;
  record: Tables[Table];
}

/** Business fields are validated by feature services. MongoDB stores a common envelope. */
export function createTableSchema(table: Table) {
  const schema = new Schema<StoredRecord>(
    {
      _id: { type: String, required: true },
      record: { type: Schema.Types.Mixed, required: true },
    },
    {
      versionKey: false,
      strict: "throw",
      autoCreate: false,
      autoIndex: false,
    },
  );
  if (table === "users") schema.index({ "record.email": 1 }, { unique: true });
  if (table === "categories")
    schema.index(
      { "record.name": 1 },
      { unique: true, collation: { locale: "en", strength: 2 } },
    );
  if (table === "products") {
    schema.index({ "record.sku": 1 }, { unique: true });
    schema.index(
      { "record.barcode": 1 },
      {
        unique: true,
        partialFilterExpression: { "record.barcode": { $type: "string" } },
      },
    );
  }
  if (table === "parties")
    schema.index({ "record.kind": 1, "record.code": 1 }, { unique: true });
  if (table === "documents" || table === "invoices")
    schema.index({ "record.number": 1 }, { unique: true });
  if (table === "requests") schema.index({ "record.key": 1 }, { unique: true });
  if (table === "sessions") schema.index({ "record.sid": 1 }, { unique: true });
  if (table === "movements") {
    schema.index(
      { "record.productId": 1, "record.sequence": 1 },
      { unique: true },
    );
    schema.index(
      { "record.sourceId": 1, "record.sourceLineId": 1 },
      { unique: true },
    );
  }
  return schema;
}
