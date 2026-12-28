import type { Document, Transaction } from "../../shared/domain.js";

export async function documentBalance(tx: Transaction, source: Document) {
  return calculateDocumentBalance(await tx.list("documents"), source);
}

export function documentBalances(
  visibleDocuments: Document[],
  allDocuments: Document[],
) {
  return visibleDocuments
    .filter(
      (document) =>
        (document.kind === "sales-order" && document.status === "issued") ||
        (document.kind === "goods-receipt" && document.status === "posted"),
    )
    .map((document) => ({
      id: document.id,
      number: document.number,
      kind: document.kind,
      partyName: document.partyName,
      ...calculateDocumentBalance(allDocuments, document),
    }));
}

function calculateDocumentBalance(documents: Document[], source: Document) {
  const creditMinor = documents
    .filter(
      (document) =>
        document.sourceId === source.id &&
        (document.kind === "customer-return" ||
          document.kind === "supplier-return") &&
        document.status === "posted",
    )
    .reduce((total, document) => total + document.totalMinor, 0);
  const normalDirection =
    source.kind === "sales-order" ? "incoming" : "outgoing";
  const settledMinor = documents
    .filter(
      (document) =>
        document.kind === "settlement" &&
        document.sourceId === source.id &&
        document.status === "posted" &&
        !document.reversedBy &&
        !document.reversalOf,
    )
    .reduce((total, document) => {
      const sign = document.direction === normalDirection ? 1 : -1;
      return total + sign * (document.amountMinor ?? 0);
    }, 0);
  return {
    totalMinor: source.totalMinor,
    creditMinor,
    settledMinor,
    balanceMinor: source.totalMinor - creditMinor - settledMinor,
    normalDirection,
  };
}
