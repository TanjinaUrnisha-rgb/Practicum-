import { useState, type ChangeEvent } from "react";
import { useApp } from "../../app/workspace-provider";
import { api } from "../../shared/http/client";
import { parseCSV } from "../../shared/lib/csv";
import { priceToMinor } from "../../shared/lib/price-display";
import { Field, Icon, Table } from "../../shared/ui/primitives";

const csvHeaders = {
  products:
    "name,sku,salePrice,barcode,baseUnit,reorderPoint,targetStock,categoryId,preferredSupplierId",
  opening: "sku,quantity,unitCost",
};

type ImportMode = keyof typeof csvHeaders;

interface PreviewRow {
  row: number;
  data: { sku: string };
  errors: string[];
}

function parseImportRows(text: string, mode: ImportMode) {
  return parseCSV(text).map((row, index) => {
    const rowNumber = index + 2;
    if (mode === "opening") {
      const unitCostMinor = priceToMinor(row.unitCost ?? "");
      if (unitCostMinor === null) {
        throw new Error(`Row ${rowNumber}: invalid unitCost.`);
      }
      return {
        sku: row.sku,
        quantity: Number(row.quantity),
        unitCostMinor,
      };
    }

    const salePriceMinor = priceToMinor(row.salePrice ?? "");
    if (salePriceMinor === null) {
      throw new Error(`Row ${rowNumber}: invalid salePrice.`);
    }
    return {
      name: row.name,
      sku: row.sku,
      salePriceMinor,
      barcode: row.barcode || undefined,
      baseUnit: row.baseUnit || "piece",
      reorderPoint: Number(row.reorderPoint || 0),
      targetStock: Number(row.targetStock || 0),
      categoryId: row.categoryId || null,
      preferredSupplierId: row.preferredSupplierId || null,
    };
  });
}

export function ImportPanel() {
  const { mutate, notify } = useApp();
  const [mode, setMode] = useState<ImportMode>("products");
  const [rows, setRows] = useState<ReturnType<typeof parseImportRows>>([]);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function clearPreview() {
    setRows([]);
    setPreview([]);
  }

  function changeMode(event: ChangeEvent<HTMLSelectElement>) {
    const selectedMode = event.target.value;
    setMode(selectedMode === "opening" ? "opening" : "products");
    clearPreview();
    setError("");
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    clearPreview();
    try {
      const importRows = parseImportRows(await file.text(), mode);
      setRows(importRows);
      setPreview(
        await api<PreviewRow[]>(`/imports/${mode}/preview`, "POST", importRows),
      );
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function commit() {
    setBusy(true);
    setError("");
    try {
      await mutate(`/imports/${mode}/commit`, "POST", rows);
      notify(`${rows.length} rows imported successfully.`);
      clearPreview();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel settings-panel">
      <div className="section-heading">
        <div>
          <h2>CSV imports</h2>
          <p>
            Preview every row before committing. Imports never overwrite
            existing stock.
          </p>
        </div>
        <Icon name="file" size={24} />
      </div>
      {error && (
        <div className="notice danger" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <Field label="Import type">
          <select value={mode} onChange={changeMode}>
            <option value="products">New product masters</option>
            <option value="opening">Opening stock documents</option>
          </select>
        </Field>
        <Field label="CSV file">
          <input
            key={mode}
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={selectFile}
          />
        </Field>
      </div>
      <div className="import-template">
        <strong>CSV headers</strong>
        <code>{csvHeaders[mode]}</code>
        <small>
          Money columns use BDT with up to two decimals. Opening imports require
          untouched SKUs and explicit opening costs.
        </small>
      </div>
      {preview.length > 0 && (
        <>
          <Table
            label="Import preview"
            rows={preview}
            columns={[
              { title: "Row", render: (entry) => entry.row },
              { title: "SKU", render: (entry) => entry.data.sku },
              {
                title: "Validation",
                render: (entry) =>
                  entry.errors.length ? (
                    <span className="danger-text">
                      {entry.errors.join("; ")}
                    </span>
                  ) : (
                    <span className="positive">Ready</span>
                  ),
              },
            ]}
          />
          <div className="form-actions">
            <button
              className="btn primary"
              disabled={busy || preview.some((entry) => entry.errors.length)}
              onClick={commit}
            >
              {busy ? "Importing…" : `Commit ${preview.length} rows`}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
