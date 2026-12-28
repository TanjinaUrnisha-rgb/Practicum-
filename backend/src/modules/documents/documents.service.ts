import type {
  Actor,
  Document,
  Store,
  Transaction,
} from "../../shared/domain.js";
import { changed, fail, get, revision } from "../../shared/values.js";
import { createOperations } from "../../shared/run-mutation.js";
import {
  transitionPurchase,
  postReceipt,
} from "../purchasing/purchasing.service.js";
import { transitionSale } from "../sales/sales.service.js";
import { postReturn } from "../returns/returns.service.js";
import { postAdjustment } from "../inventory/counts-and-adjustments.js";
import {
  postSettlement,
  reverseSettlement,
} from "../settlements/settlements.service.js";
import { buildDocumentDraft } from "./document-draft.js";
import { documentInput } from "./document-input.js";
import { createOpeningImport } from "./opening-import.js";
import { reversePosting } from "./reverse-posting.js";

function permission(kind: Document["kind"]) {
  return ["sales-order", "settlement"].includes(kind)
    ? ("staff" as const)
    : ("manager" as const);
}
function assertOwner(actor: Actor, document: Document) {
  if (actor.role === "clerk" && document.actorId !== actor.id)
    fail("Access to this sale is restricted.", "FORBIDDEN", 403);
}
export function createDocuments(store: Store) {
  const mutate = createOperations(store);
  return {
    ...createOpeningImport(store, buildDocumentDraft),
    save(
      actor: Actor,
      requestId: string,
      input: unknown,
      id?: string,
      expectedRevision = 0,
    ) {
      const data = documentInput.parse(input);
      return mutate(
        actor,
        "document.save",
        requestId,
        { data, id, expectedRevision },
        permission(data.kind),
        async (tx, current) => {
          const before = id ? await get(tx, "documents", id) : undefined;
          if (before) {
            assertOwner(current, before);
            revision(before, expectedRevision);
            if (before.kind !== data.kind || before.status !== "draft")
              fail("Only draft documents can be edited.");
          }
          const record = await buildDocumentDraft(tx, current, data, before);
          await tx.put("documents", record);
          return record;
        },
      );
    },
    async action(
      actor: Actor,
      requestId: string,
      id: string,
      action: string,
      expectedRevision: number,
      reason = "",
    ) {
      const kind = await store.transaction(
        async (tx) => (await get(tx, "documents", id)).kind,
      );
      return mutate(
        actor,
        "document." + action,
        requestId,
        { id, action, expectedRevision, reason },
        permission(kind),
        async (tx, current) => {
          const document = await get(tx, "documents", id);
          assertOwner(current, document);
          if (
            (action === "post" && document.status === "posted") ||
            (action === "issue" && document.status === "issued")
          )
            return document;
          revision(document, expectedRevision);
          if (action === "close" && reason.trim())
            document.reason = reason.trim();

          await applyDocumentAction(tx, current, document, action);
          const updated = changed(document);
          await tx.put("documents", updated);
          return updated;
        },
      );
    },
  };
}

async function applyDocumentAction(
  tx: Transaction,
  actor: Actor,
  document: Document,
  action: string,
) {
  const { kind, status } = document;
  if (kind === "purchase-order")
    return transitionPurchase(tx, document, action);
  if (kind === "sales-order")
    return transitionSale(tx, actor, document, action);

  const isDraft = status === "draft";
  const isStockCount = kind === "stock-count";
  if (action === "cancel" && isDraft) {
    document.status = "cancelled";
    return;
  }
  if (action === "submit" && isStockCount && isDraft) {
    document.status = "submitted";
    return;
  }
  if (
    action === "post" &&
    (isDraft || (isStockCount && status === "submitted"))
  ) {
    await postDocument(tx, actor, document);
    document.status = "posted";
    document.postedAt = new Date().toISOString();
    return;
  }
  if (action === "reverse") {
    const canReversePayment =
      kind === "settlement" &&
      status === "posted" &&
      !document.reversedBy &&
      !document.reversalOf;
    return canReversePayment
      ? reverseSettlement(tx, actor, document)
      : reversePosting(tx, actor, document);
  }
  fail("Document transition is not allowed.");
}

function postDocument(tx: Transaction, actor: Actor, document: Document) {
  switch (document.kind) {
    case "goods-receipt":
      return postReceipt(tx, actor, document);
    case "customer-return":
    case "supplier-return":
      return postReturn(tx, actor, document);
    case "adjustment":
    case "stock-count":
      return postAdjustment(tx, actor, document);
    case "settlement":
      return postSettlement(tx, actor, document);
    default:
      return fail("Unsupported document.");
  }
}
