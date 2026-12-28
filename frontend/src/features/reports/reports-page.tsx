import { useEffect, useState } from "react";
import { useApp } from "../../app/workspace-provider";
import { api, download } from "../../shared/http/client";
import {
  Empty,
  Field,
  Icon,
  money,
  Pager,
  Table,
} from "../../shared/ui/primitives";

type ReportRow = Record<string, unknown>;

const pageSize = 15;
const hiddenColumns = new Set([
  "id",
  "createdAt",
  "updatedAt",
  "revision",
  "sourceId",
  "sourceLineId",
  "productId",
  "actorId",
]);

const reports = [
  ["stock", "Stock on hand"],
  ["valuation", "Inventory valuation"],
  ["movements", "Stock movements"],
  ["reorder", "Replenishment"],
  ["purchases", "Purchase receipts"],
  ["sales", "Sales, returns & margin"],
  ["returns", "Returns & dispositions"],
  ["counts", "Stock counts"],
  ["balances", "Customer & supplier balances"],
  ["payments", "Payments & refunds"],
  ["reconciliation", "Inventory reconciliation"],
  ["audit", "Audit trail"],
];
function columnHeading(key: string) {
  return key
    .replace(/Minor$/, " (BDT)")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatCell(key: string, value: unknown) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key.endsWith("Minor")) return money(value as number | undefined);
  if (value === null) return "—";
  return String(value ?? "");
}

function reportColumns(rows: ReportRow[]) {
  const keys = new Set(rows.flatMap((row) => Object.keys(row)));
  return [...keys]
    .filter((key) => !hiddenColumns.has(key))
    .map((key) => ({
      title: columnHeading(key),
      render: (row: ReportRow) => formatCell(key, row[key]),
      className:
        key.endsWith("Minor") || typeof rows[0]?.[key] === "number"
          ? "numeric"
          : "",
    }));
}

export function ReportsPage() {
  const { data, notify } = useApp();
  const [name, setName] = useState("stock");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [productId, setProduct] = useState("");
  const [categoryId, setCategory] = useState("");
  const [partyId, setParty] = useState("");
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const isStockBalance = name === "stock" || name === "valuation";
  const supportsDates = !["balances", "reorder", "reconciliation"].includes(
    name,
  );
  const supportsProducts = !["balances", "payments", "audit"].includes(name);
  const supportsParties = [
    "sales",
    "purchases",
    "returns",
    "balances",
    "payments",
  ].includes(name);
  const filters = new URLSearchParams();
  if (supportsDates && from) filters.set("from", from);
  if (supportsDates && to) filters.set("to", to);
  if (supportsProducts && productId) filters.set("productId", productId);
  if (supportsProducts && categoryId) filters.set("categoryId", categoryId);
  if (supportsParties && partyId) filters.set("partyId", partyId);
  const path = `/reports/${name}?${filters}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPage(1);

    async function loadReport() {
      try {
        const reportRows = await api<ReportRow[]>(path);
        if (active) setRows(reportRows);
      } catch (error) {
        if (active) setError((error as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadReport();

    return () => {
      active = false;
    };
  }, [path]);

  const grossTotal = rows.reduce(
    (total, row) =>
      total + (typeof row.totalMinor === "number" ? row.totalMinor : 0),
    0,
  );
  const totalLabel = name === "payments" ? "Net cash movement" : "Gross total";

  async function exportReport() {
    try {
      await download(`${path}&format=csv`, `${name}.csv`);
    } catch (error) {
      notify((error as Error).message);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">See the bigger picture</div>
          <h1>Reports & insights</h1>
          <p>
            Real numbers from posted business records, with a clear trail back
            to your stock.
          </p>
        </div>
        <button
          className="btn primary"
          disabled={loading || Boolean(error)}
          onClick={exportReport}
        >
          <Icon name="download" size={18} />
          Export current report
        </button>
      </div>
      <section className="panel report-filters">
        <div className="form-grid report-grid">
          <Field label="Report">
            <select value={name} onChange={(e) => setName(e.target.value)}>
              {reports.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="From date">
            <input
              type="date"
              disabled={!supportsDates || isStockBalance}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label={isStockBalance ? "As of end of date" : "To date"}>
            <input
              type="date"
              disabled={!supportsDates}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Field label="Product">
            <select
              value={productId}
              disabled={!supportsProducts}
              onChange={(e) => setProduct(e.target.value)}
            >
              <option value="">All products</option>
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <select
              value={categoryId}
              disabled={!supportsProducts}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Counterparty">
            <select
              value={partyId}
              disabled={!supportsParties}
              onChange={(e) => setParty(e.target.value)}
            >
              <option value="">All counterparties</option>
              {data.parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>
      <div className="report-summary">
        <h2>{reports.find(([id]) => id === name)?.[1]}</h2>
        <span>
          {rows.length} matching rows
          {rows.some((row) => "totalMinor" in row) &&
            ` · ${totalLabel} ${money(grossTotal)}`}
        </span>
      </div>
      {error && (
        <div className="notice danger" role="alert">
          {error}
        </div>
      )}
      <section className="panel">
        {loading ? (
          <div className="empty" aria-live="polite">
            Loading report…
          </div>
        ) : (
          <>
            <Table
              label="Inventory business report"
              rows={rows.slice((page - 1) * pageSize, page * pageSize)}
              columns={reportColumns(rows)}
              empty={
                <Empty
                  title="No records in this selection"
                  description="Try a wider date range or different filters."
                />
              }
            />
            <Pager
              page={page}
              total={rows.length}
              pageSize={pageSize}
              onPage={setPage}
            />
          </>
        )}
      </section>
      <p className="page-footnote">
        Dates use Asia/Dhaka. Valuation uses posted moving weighted-average
        costs. Margin excludes line tax and includes posted issued cost; this
        report does not establish statutory accounting compliance.
      </p>
      {name === "reconciliation" && (
        <p className="notice">
          All differences should be zero. Review exceptions before continuing
          operations; never overwrite the balance to hide a mismatch.
        </p>
      )}
      {name === "sales" && (
        <p className="notice">
          Sales are selected by issue date. Their net margin includes posted
          customer returns through the selected end date; discarded returns
          restore no inventory cost.
        </p>
      )}
      {name === "balances" && (
        <p className="notice">
          Current outstanding amounts and refund obligations. Credits and cash
          refunds are tracked separately; this is a current balance report.
        </p>
      )}
    </>
  );
}
