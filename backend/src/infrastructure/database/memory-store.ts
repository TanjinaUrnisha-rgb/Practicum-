import type {
  Entity,
  Store,
  Table,
  Tables,
  Transaction,
} from "../../shared/domain.js";
import { randomBytes } from "node:crypto";
import { tables } from "./tables.js";

/** Explicit sample-data runtime. A failed operation discards its complete working snapshot. */
export function createMemoryStore(): Store {
  let data = Object.fromEntries(
    tables.map((table) => [table, new Map<string, Entity>()]),
  ) as Record<Table, Map<string, Entity>>;
  let tail: Promise<unknown> = Promise.resolve();
  return {
    mode: "demo",
    requestSecret: randomBytes(32),
    transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
      const operation = tail.then(async () => {
        const working = structuredClone(data);
        const tx: Transaction = {
          async get<K extends Table>(table: K, id: string) {
            return structuredClone(working[table].get(id) ?? null) as
              | Tables[K]
              | null;
          },
          async list<K extends Table>(table: K) {
            return structuredClone([...working[table].values()]) as Tables[K][];
          },
          async put(table, record) {
            working[table].set(record.id, structuredClone(record));
          },
        };
        const result = await work(tx);
        data = working;
        return structuredClone(result);
      });
      tail = operation.catch(() => undefined);
      return operation;
    },
    async close() {
      await tail;
    },
  };
}
