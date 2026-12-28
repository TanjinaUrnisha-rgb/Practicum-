export type Role = "admin" | "manager" | "clerk";
export interface Entity {
  id: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
}
export interface User extends Entity {
  name: string;
  email: string;
  role: Role;
  status: "active" | "suspended";
  passwordHash: string;
  credentialVersion: string;
}
export interface Session extends Entity {
  sid: string;
  userId: string;
  credentialVersion: string;
  refreshHash: string;
  usedHashes: string[];
  expiresAt: string;
  revoked: boolean;
}
export type Actor = Pick<
  User,
  "id" | "name" | "email" | "role" | "status" | "credentialVersion"
>;
export interface Category extends Entity {
  name: string;
  status: "active" | "inactive";
}
export interface Product extends Entity {
  name: string;
  sku: string;
  barcode?: string;
  description: string;
  categoryId: string | null;
  baseUnit: string;
  status: "draft" | "active" | "inactive";
  salePriceMinor: number;
  stockQuantity: number;
  reservedQuantity: number;
  stockValueMinor: number;
  stockRevision: number;
  reorderPoint: number;
  targetStock: number;
  preferredSupplierId: string | null;
  imageIds: string[];
}
export interface Party extends Entity {
  kind: "supplier" | "customer";
  code: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  status: "active" | "inactive";
}
export interface Settings extends Entity {
  name: string;
  address: string;
  phone: string;
  email: string;
  defaultTaxBps: number;
  currency: "BDT";
  timezone: "Asia/Dhaka";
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
  costMinor: number;
  rejectedQuantity?: number;
}
export interface Document extends Entity {
  kind:
    | "purchase-order"
    | "goods-receipt"
    | "sales-order"
    | "customer-return"
    | "supplier-return"
    | "adjustment"
    | "stock-count"
    | "settlement";
  number: string;
  status: string;
  partyId: string | null;
  partyName: string;
  sourceId: string | null;
  lines: Line[];
  totalMinor: number;
  notes: string;
  actorId: string;
  actorName: string;
  postedAt: string | null;
  expectedDate?: string;
  reason?: string;
  adjustmentType?: "opening" | "loss" | "correction";
  snapshots?: Record<string, { quantity: number; revision: number }>;
  disposition?: "restock" | "discard";
  sourceLineId?: string;
  amountMinor?: number;
  method?: string;
  direction?: "incoming" | "outgoing";
  paymentReference?: string;
  actualReceived?: Record<string, number>;
  invoiceId?: string;
  reversedBy?: string;
  reversalOf?: string;
  refundedCostMinor?: number;
  valuationVarianceMinor?: number;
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
  valueDeltaMinor: number;
  valueAfterMinor: number;
  postedAt: string;
}
export interface Audit extends Entity {
  actorId: string;
  actorName: string;
  action: string;
  entityId: string;
  detail: string;
}
export interface RequestRecord extends Entity {
  key: string;
  fingerprint: string;
  result: unknown;
}
export interface Image extends Entity {
  productId: string;
  mime: string;
  alt: string;
  bytes: string;
}
export interface Counter extends Entity {
  name: string;
  value: number;
}
export interface Tables {
  users: User;
  sessions: Session;
  categories: Category;
  products: Product;
  parties: Party;
  settings: Settings;
  documents: Document;
  invoices: Invoice;
  movements: Movement;
  audit: Audit;
  requests: RequestRecord;
  images: Image;
  counters: Counter;
}
export type Table = keyof Tables;
export interface Transaction {
  get<K extends Table>(table: K, id: string): Promise<Tables[K] | null>;
  list<K extends Table>(table: K): Promise<Tables[K][]>;
  put<K extends Table>(table: K, record: Tables[K]): Promise<void>;
}
export interface Store {
  mode: "demo" | "mongo" | "deferred";
  requestSecret: Buffer;
  transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
