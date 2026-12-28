import type { Doc, Kind, Line, Product } from "../../shared/http/contracts";
import { priceToMinor } from "../../shared/lib/price-display";

export type DraftLine = {
  productId: string;
  quantity: string;
  price: string;
  discount: string;
  tax: string;
  rejected: string;
};

export function isReturnDocument(kind: Kind) {
  return kind === "customer-return" || kind === "supplier-return";
}

export function getEligibleSources(kind: Kind, documents: Doc[]) {
  switch (kind) {
    case "goods-receipt":
      return documents.filter(
        (document) =>
          document.kind === "purchase-order" &&
          ["confirmed", "partially_received"].includes(document.status),
      );
    case "customer-return":
      return documents.filter(
        (document) =>
          document.kind === "sales-order" &&
          ["issued", "posted"].includes(document.status),
      );
    case "supplier-return":
      return documents.filter(
        (document) =>
          document.kind === "goods-receipt" &&
          ["issued", "posted"].includes(document.status),
      );
    case "settlement":
      return documents.filter(
        (document) =>
          (document.kind === "sales-order" && document.status === "issued") ||
          (document.kind === "goods-receipt" && document.status === "posted"),
      );
    default:
      return [];
  }
}

export function createDraftLine(
  kind: Kind,
  defaultTaxBps: number,
  productId: string,
  product?: Product,
): DraftLine {
  let price = "";
  if (kind === "sales-order") {
    price = String((product?.salePriceMinor ?? 0) / 100);
  } else if (
    (kind === "stock-count" || kind === "adjustment") &&
    product &&
    product.stockQuantity > 0
  ) {
    const averageCostMinor = Math.round(
      (product.stockValueMinor ?? 0) / product.stockQuantity,
    );
    price = String(averageCostMinor / 100);
  }

  return {
    productId,
    quantity: "1",
    price,
    discount: "0",
    tax: String(defaultTaxBps / 100),
    rejected: "0",
  };
}

export function copyDraftLine(line: Line): DraftLine {
  return {
    productId: line.productId,
    quantity: String(line.quantity),
    price: String(line.unitPriceMinor / 100),
    discount: String(line.discountMinor / 100),
    tax: String(line.taxBps / 100),
    rejected: String(line.rejectedQuantity ?? 0),
  };
}

export function createSourceDraftLine(line: Line, quantity: number): DraftLine {
  return {
    ...copyDraftLine(line),
    quantity: String(quantity),
    discount: "0",
    rejected: "0",
  };
}

export function getReceiptDraftLines(order: Doc): DraftLine[] {
  const receiptLines: DraftLine[] = [];
  for (const line of order.lines) {
    const receivedQuantity = order.actualReceived?.[line.id] ?? 0;
    const remainingQuantity = line.quantity - receivedQuantity;
    if (remainingQuantity > 0) {
      receiptLines.push(createSourceDraftLine(line, remainingQuantity));
    }
  }
  return receiptLines;
}

interface DocumentDraftFields {
  kind: Kind;
  partyId: string;
  sourceId: string;
  sourceLineId: string;
  adjustmentType: string;
  lines: DraftLine[];
}

export function buildDocumentDraft(
  form: FormData,
  {
    kind,
    partyId,
    sourceId,
    sourceLineId,
    adjustmentType,
    lines,
  }: DocumentDraftFields,
) {
  const readField = (name: string) => String(form.get(name) ?? "");
  const draft = {
    kind,
    partyId: partyId || null,
    sourceId: sourceId || null,
    notes: readField("notes"),
  };

  if (kind === "settlement") {
    const amountMinor = priceToMinor(readField("amount"));
    if (amountMinor === null || amountMinor <= 0) {
      throw new Error("Enter a positive payment amount.");
    }
    return {
      ...draft,
      amountMinor,
      direction: readField("direction"),
      method: readField("method"),
      paymentReference: readField("paymentReference"),
    };
  }

  const draftWithLines = {
    ...draft,
    lines: lines.map((line) => serializeLine(line, kind === "goods-receipt")),
  };

  switch (kind) {
    case "customer-return":
      return {
        ...draftWithLines,
        sourceLineId,
        disposition: readField("disposition"),
      };
    case "supplier-return":
      return { ...draftWithLines, sourceLineId };
    case "adjustment":
      return { ...draftWithLines, adjustmentType };
    case "purchase-order": {
      const expectedDate = readField("expectedDate");
      return expectedDate
        ? { ...draftWithLines, expectedDate }
        : draftWithLines;
    }
    default:
      return draftWithLines;
  }
}

function serializeLine(line: DraftLine, isGoodsReceipt: boolean) {
  const unitPriceMinor = priceToMinor(line.price);
  const discountMinor = priceToMinor(line.discount);
  if (unitPriceMinor === null || discountMinor === null) {
    throw new Error("Enter valid money amounts with up to two decimals.");
  }
  return {
    productId: line.productId,
    quantity: Number(line.quantity),
    unitPriceMinor,
    discountMinor,
    taxBps: Math.round(Number(line.tax) * 100),
    ...(isGoodsReceipt ? { rejectedQuantity: Number(line.rejected) } : {}),
  };
}
