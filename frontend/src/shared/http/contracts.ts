export interface Entity {
  id: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}
export type Role = "admin" | "manager" | "clerk";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: string;
  revision?: number;
}
export interface Product extends Entity {
  name: string;
  sku: string;
  barcode?: string;
  description: string;
  categoryId: string | null;
  baseUnit: string;
  status: string;
  salePriceMinor: number;
  stockQuantity: number;
  reservedQuantity: number;
  stockValueMinor?: number;
  stockRevision: number;
  reorderPoint: number;
  targetStock: number;
  preferredSupplierId: string | null;
  imageIds: string[];
}
export interface Party extends Entity {
  kind: "supplier" | "customer";
  name: string;
  code: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  status: string;
}
export interface Category extends Entity {
  name: string;
  status: string;
}
export interface Line {
  id: string;
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceMinor: number;
  discountMinor: number;
  taxBps: number;
  netMinor: number;
  taxMinor: number;
  totalMinor: number;
  costMinor?: number;
  rejectedQuantity?: number;
}
export type Kind =
  | "purchase-order"
  | "goods-receipt"
  | "sales-order"
  | "customer-return"
  | "supplier-return"
  | "adjustment"
  | "stock-count"
  | "settlement";
export interface Doc extends Entity {
  kind: Kind;
  number: string;
  status: string;
  partyId: string | null;
  partyName: string;
  sourceId: string | null;
  sourceLineId?: string;
  lines: Line[];
  totalMinor: number;
  notes: string;
  actorId: string;
  actorName: string;
  postedAt: string | null;
  expectedDate?: string;
  reason?: string;
  adjustmentType?: string;
  disposition?: string;
  snapshots?: Record<string, { quantity: number; revision: number }>;
  actualReceived?: Record<string, number>;
  invoiceId?: string;
  amountMinor?: number;
  direction?: string;
  method?: string;
  paymentReference?: string;
  reversedBy?: string;
  reversalOf?: string;
  valuationVarianceMinor?: number;
}
export interface Settings extends Entity {
  name: string;
  address: string;
  phone: string;
  email: string;
  defaultTaxBps: number;
  currency: string;
  timezone: string;
}
export interface Invoice extends Entity {
  number: string;
  saleId: string;
  saleNumber: string;
  customerName: string;
  business: Settings;
  lines: Line[];
  totalMinor: number;
  issuedAt: string;
}
export interface Movement extends Entity {
  productId: string;
  sku: string;
  productName: string;
  sequence: number;
  sourceId: string;
  sourceNumber: string;
  sourceLineId: string;
  type: string;
  actorId: string;
  actorName: string;
  reason: string;
  quantityDelta: number;
  quantityAfter: number;
  valueDeltaMinor?: number;
  valueAfterMinor?: number;
  postedAt: string;
}
export interface Reorder {
  productId: string;
  sku: string;
  name: string;
  available: number;
  reorderPoint: number;
  targetStock: number;
  openPurchaseQuantity: number;
  suggestedQuantity: number;
  supplierId: string | null;
}
export interface Balance {
  id: string;
  number: string;
  kind: string;
  partyName: string;
  totalMinor: number;
  creditMinor: number;
  settledMinor: number;
  balanceMinor: number;
  normalDirection: string;
}
export interface Workspace {
  settings: Settings;
  products: Product[];
  categories: Category[];
  parties: Party[];
  documents: Doc[];
  invoices: Invoice[];
  movements: Movement[];
  reorder: Reorder[];
  balances: Balance[];
  staff: User[];
  audit: Array<
    Entity & {
      actorId: string;
      actorName: string;
      action: string;
      entityId: string;
      detail: string;
    }
  >;
  reconciliation: Array<{
    sku: string;
    quantityDifference: number;
    valueDifferenceMinor: number;
    reservationDifference: number;
  }>;
  stats: {
    products: number;
    physical: number;
    reserved: number;
    available: number;
    lowStock: number;
    openPurchases: number;
    openSales: number;
    valueMinor?: number;
  };
}
export const kindLabels: Record<Kind, string> = {
  "purchase-order": "Purchase order",
  "goods-receipt": "Goods receipt",
  "sales-order": "Sales order",
  "customer-return": "Customer return",
  "supplier-return": "Supplier return",
  adjustment: "Stock adjustment",
  "stock-count": "Stock count",
  settlement: "Payment",
};
