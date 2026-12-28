import mongoose, { type ClientSession, type Model } from "mongoose";
import type { Store, Table, Tables, Transaction } from "../../shared/domain.js";
import { createTableSchema, type StoredRecord } from "./mongo-schema.js";
import { tables } from "./tables.js";

type TableModels = Record<Table, Model<StoredRecord>>;

/** Typed business records are validated by feature services. Each entity has its own collection and unique indexes. */
export async function createMongoStore(
  uri: string,
  database: string,
  initialize = false,
  requestSecret = Buffer.from(
    process.env.AUTH_JWT_SECRET_KEY ?? "",
    "base64url",
  ),
): Promise<Store> {
  if (requestSecret.length !== 32)
    throw new Error(
      "A 32-byte authentication key is required for persistent operation fingerprints.",
    );
  if (
    !/^[a-zA-Z0-9_-]{1,63}$/.test(database) ||
    ["admin", "local", "config"].includes(database)
  )
    throw new Error("Use a dedicated inventory database.");
  const connection = await mongoose
    .createConnection(uri, {
      dbName: database,
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 5000,
    })
    .asPromise();
  const models = {} as TableModels;
  for (const table of tables) {
    const model = connection.model(table, createTableSchema(table), table);
    models[table] = model;
    if (initialize) {
      await model.createCollection();
      await model.createIndexes();
    }
  }
  return {
    mode: "mongo",
    requestSecret,
    async transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
      const session = await connection.startSession();
      try {
        // Driver retries write conflicts with a fresh snapshot; no external side effects occur in the callback.
        return await session.withTransaction(
          async () => {
            return work(transactionAdapter(models, session));
          },
          {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" },
          },
        );
      } finally {
        await session.endSession();
      }
    },
    async close() {
      await connection.close();
    },
  };
}

function transactionAdapter(
  models: TableModels,
  session: ClientSession,
): Transaction {
  return {
    async get<K extends Table>(table: K, id: string) {
      const row = await models[table]
        .findById(id)
        .session(session)
        .lean()
        .exec();
      return (row?.record as Tables[K] | undefined) ?? null;
    },
    async list<K extends Table>(table: K) {
      const rows = await models[table].find().session(session).lean().exec();
      return rows.map((row) => row.record as Tables[K]);
    },
    async put(table, record) {
      await models[table]
        .replaceOne(
          { _id: record.id },
          { _id: record.id, record },
          { upsert: true, session },
        )
        .exec();
    },
  };
}
