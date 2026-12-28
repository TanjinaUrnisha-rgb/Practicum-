import { useApp } from "../../app/workspace-provider";
import { RecordEditor } from "../../shared/ui/record-editor";
import { Field } from "../../shared/ui/primitives";
import type { Product } from "../../shared/http/contracts";
import { priceToMinor } from "../../shared/lib/price-display";
export function ProductEditor({
  record,
  onClose,
}: {
  record?: Product;
  onClose: () => void;
}) {
  const { data, mutate } = useApp();
  const initial = record;
  return (
    <RecordEditor
      kind={"product"}
      resource="products"
      record={record}
      onClose={onClose}
      onSave={mutate}
      fields={(v) => {
        const price = priceToMinor(v("salePrice"));
        if (price === null)
          throw new Error("Enter a valid price with up to two decimals.");
        return {
          sku: v("sku"),
          barcode: v("barcode"),
          description: v("description"),
          categoryId: v("categoryId") || null,
          baseUnit: v("baseUnit"),
          salePriceMinor: price,
          reorderPoint: Number(v("reorderPoint")),
          targetStock: Number(v("targetStock")),
          preferredSupplierId: v("supplierId") || null,
        };
      }}
    >
      <>
        <Field label="SKU">
          <input
            name="sku"
            defaultValue={initial?.sku ?? ""}
            required
            placeholder="e.g. NB-001"
          />
        </Field>
        <Field label="Barcode (optional)">
          <input name="barcode" defaultValue={initial?.barcode ?? ""} />
        </Field>
        <Field label="Category">
          <select name="categoryId" defaultValue={initial?.categoryId ?? ""}>
            <option value="">Uncategorized</option>
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Base unit"
          hint={
            initial?.stockRevision ? "Fixed after stock activity." : undefined
          }
        >
          <input
            name="baseUnit"
            defaultValue={initial?.baseUnit ?? "piece"}
            readOnly={Boolean(initial?.stockRevision)}
            required
          />
        </Field>
        <Field label="Selling price (BDT)">
          <input
            name="salePrice"
            type="number"
            min="0"
            step="0.01"
            defaultValue={initial ? initial.salePriceMinor / 100 : ""}
            required
          />
        </Field>
        <Field label="Preferred supplier">
          <select
            name="supplierId"
            defaultValue={initial?.preferredSupplierId ?? ""}
          >
            <option value="">None</option>
            {data.parties
              .filter((p) => p.kind === "supplier")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Reorder point">
          <input
            name="reorderPoint"
            type="number"
            min="0"
            step="1"
            defaultValue={initial?.reorderPoint ?? 0}
            required
          />
        </Field>
        <Field label="Target stock">
          <input
            name="targetStock"
            type="number"
            min="0"
            step="1"
            defaultValue={initial?.targetStock ?? 0}
            required
          />
        </Field>
        <div className="span-2">
          <Field label="Description">
            <textarea
              name="description"
              rows={3}
              defaultValue={initial?.description ?? ""}
            />
          </Field>
        </div>
      </>
    </RecordEditor>
  );
}
