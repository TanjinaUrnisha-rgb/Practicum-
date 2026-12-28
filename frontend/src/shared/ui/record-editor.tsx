import { useState, type FormEvent, type ReactNode } from "react";
import { FocusedDialog } from "./focused-dialog";
import { Field } from "./primitives";
export interface EditableRecord {
  id: string;
  name: string;
  status: string;
  revision?: number;
}
export function RecordEditor({
  kind,
  record,
  onClose,
  resource,
  fields,
  children,
  onSave,
}: {
  kind: "product" | "category" | "supplier" | "customer" | "staff";
  record?: EditableRecord;
  onClose: () => void;
  resource: string;
  fields?: (value: (key: string) => string) => Record<string, unknown>;
  children?: ReactNode;
  onSave: (
    path: string,
    method: string,
    body: { data: Record<string, unknown>; revision: number },
  ) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const form = new FormData(event.currentTarget);
      const readField = (key: string) => String(form.get(key) ?? "");
      const payload = {
        name: readField("name"),
        status: readField("status") || "active",
        ...fields?.(readField),
      };
      await onSave(
        "/" + resource + (record ? "/" + record.id : ""),
        record ? "PUT" : "POST",
        { data: payload, revision: record?.revision ?? 0 },
      );
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <FocusedDialog
      title={`${record ? "Edit" : "New"} ${kind}`}
      description="Keep your business records clear and up to date."
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={save}>
        {error && (
          <div className="notice danger" role="alert">
            {error}
          </div>
        )}
        <div className="form-grid">
          <Field label="Name">
            <input
              name="name"
              defaultValue={record?.name ?? ""}
              required
              maxLength={180}
            />
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={record?.status ?? "active"}>
              {kind === "staff" ? (
                <>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </>
              ) : (
                <>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  {kind === "product" && <option value="draft">Draft</option>}
                </>
              )}
            </select>
          </Field>
          {children}
        </div>
        <div className="form-actions">
          <button
            className="btn"
            type="button"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? "Saving…" : record ? "Save changes" : "Create " + kind}
          </button>
        </div>
      </form>
    </FocusedDialog>
  );
}
