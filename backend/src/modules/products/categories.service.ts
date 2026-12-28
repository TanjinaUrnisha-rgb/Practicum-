import { z } from "zod";
import type { Actor, Store } from "../../shared/domain.js";
import {
  base,
  changed,
  fail,
  get,
  revision,
  text,
} from "../../shared/values.js";
import { createOperations } from "../../shared/run-mutation.js";
export function createCategories(store: Store) {
  const mutate = createOperations(store);
  return {
    category(
      actor: Actor,
      requestId: string,
      input: unknown,
      id?: string,
      expectedRevision = 0,
    ) {
      const data = z
        .object({
          name: text,
          status: z.enum(["active", "inactive"]).default("active"),
        })
        .strict()
        .parse(input);
      return mutate(
        actor,
        "category.save",
        requestId,
        { data, id, expectedRevision },
        "manager",
        async (tx) => {
          const before = id ? await get(tx, "categories", id) : null;
          if (before) revision(before, expectedRevision);
          if (
            (await tx.list("categories")).some(
              (c) =>
                c.id !== id && c.name.toLowerCase() === data.name.toLowerCase(),
            )
          )
            fail("Category already exists.");
          const record = before
            ? changed({ ...before, ...data })
            : { ...base(), ...data };
          await tx.put("categories", record);
          return record;
        },
      );
    },
  };
}
