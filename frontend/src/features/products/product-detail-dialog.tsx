import { useRef, useState } from "react";
import { useApp } from "../../app/workspace-provider";
import { response } from "../../shared/http/client";
import type { Product } from "../../shared/http/contracts";
import { FocusedDialog } from "../../shared/ui/focused-dialog";
import {
  Badge,
  date,
  money,
  Pager,
  ProductArt,
  Table,
} from "../../shared/ui/primitives";

export function ProductDetailDialog({
  id,
  onClose,
  onEdit,
}: {
  id: string;
  onClose: () => void;
  onEdit: (product: Product) => void;
}) {
  const { data, manager, refresh, mutate } = useApp();
  const p = data.products.find((p) => p.id === id)!;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const retry = useRef<{ name: string; key: string } | null>(null);
  const rows = data.movements.filter((m) => m.productId === p.id);
  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const name = [file.name, file.size, file.lastModified].join(":");
      if (retry.current?.name !== name)
        retry.current = { name, key: crypto.randomUUID() };
      const res = await response(`/products/${id}/images`, {
        method: "POST",
        headers: {
          "Content-Type": file.type,
          "Idempotency-Key": retry.current.key,
        },
        body: file,
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error?.message ?? "Upload failed");
      }
      retry.current = null;
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <FocusedDialog
      title={p.name}
      description={p.sku}
      onClose={onClose}
      busy={busy}
    >
      {error && <div className="notice danger">{error}</div>}
      <div className="product-detail-hero">
        <ProductArt sku={p.sku} imageId={p.imageIds[0]} />
        <div>
          <Badge value={p.status} />
          <p>{p.description || "No description added."}</p>
          <small>
            {p.baseUnit} · {p.barcode ?? "No barcode"}
          </small>
        </div>
      </div>
      <div className="mini-stats">
        <div>
          Physical<strong>{p.stockQuantity}</strong>
        </div>
        <div>
          Reserved<strong>{p.reservedQuantity}</strong>
        </div>
        <div>
          Available<strong>{p.stockQuantity - p.reservedQuantity}</strong>
        </div>
        {manager && (
          <div>
            Stock value<strong>{money(p.stockValueMinor)}</strong>
          </div>
        )}
      </div>
      <div className="detail-meta">
        <div>
          <span>Sale price</span>
          <strong>{money(p.salePriceMinor)}</strong>
        </div>
        <div>
          <span>Reorder point / target</span>
          <strong>
            {p.reorderPoint} / {p.targetStock}
          </strong>
        </div>
        <div>
          <span>Category</span>
          <strong>
            {data.categories.find((c) => c.id === p.categoryId)?.name ??
              "Uncategorized"}
          </strong>
        </div>
        <div>
          <span>Preferred supplier</span>
          <strong>
            {data.parties.find((s) => s.id === p.preferredSupplierId)?.name ??
              "—"}
          </strong>
        </div>
      </div>
      {manager && (
        <>
          <div className="section-heading">
            <h3>Product images</h3>
            <label className="btn small">
              {busy ? "Uploading…" : "Add image"}
              <input
                className="sr-only"
                aria-label="Upload product image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => {
                  if (e.target.files?.[0]) upload(e.target.files[0]);
                }}
              />
            </label>
          </div>
          <div className="image-gallery">
            {p.imageIds.map((imageId, index) => (
              <div key={imageId}>
                <ProductArt sku={p.sku} imageId={imageId} />
                <small>
                  {index === 0 ? "Primary" : "Image " + (index + 1)}
                </small>
                <button
                  className="link"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await mutate(
                        `/products/${id}/images/${imageId}`,
                        "PATCH",
                        { action: "primary" },
                      );
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  Set primary
                </button>
                <button
                  className="link danger-text"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await mutate(
                        `/products/${id}/images/${imageId}`,
                        "PATCH",
                        { action: "remove" },
                      );
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="section-heading">
        <h3>Movement history</h3>
        <span className="muted">{rows.length} records</span>
      </div>
      <Table
        label="Product movement history"
        rows={rows.slice((page - 1) * 8, page * 8)}
        columns={[
          { title: "Date", render: (m) => date(m.postedAt) },
          {
            title: "Document",
            render: (m) => <span className="mono">{m.sourceNumber}</span>,
          },
          {
            title: "Change",
            render: (m) => (
              <span
                className={m.quantityDelta > 0 ? "positive" : "danger-text"}
              >
                {m.quantityDelta > 0 ? "+" : ""}
                {m.quantityDelta}
              </span>
            ),
          },
          { title: "After", render: (m) => m.quantityAfter },
          {
            title: "Actor / reason",
            render: (m) => (
              <>
                {m.actorName}
                <small className="block muted">{m.reason}</small>
              </>
            ),
          },
        ]}
      />
      <Pager page={page} total={rows.length} pageSize={8} onPage={setPage} />
      {manager && (
        <div className="form-actions">
          <button className="btn primary" onClick={() => onEdit(p)}>
            Edit product
          </button>
        </div>
      )}
    </FocusedDialog>
  );
}
