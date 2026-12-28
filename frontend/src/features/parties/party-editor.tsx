import { useApp } from "../../app/workspace-provider";
import { RecordEditor } from "../../shared/ui/record-editor";
import { Field } from "../../shared/ui/primitives";
import type { Party } from "../../shared/http/contracts";
export function PartyEditor({
  kind,
  record,
  onClose,
}: {
  kind: "supplier" | "customer";
  record?: Party;
  onClose: () => void;
}) {
  const { mutate } = useApp();
  const initial = record;
  return (
    <RecordEditor
      kind={kind}
      resource="parties"
      record={record}
      onClose={onClose}
      onSave={mutate}
      fields={(v) => {
        return {
          kind,
          code: v("code"),
          email: v("email"),
          phone: v("phone"),
          address: v("address"),
          notes: v("notes"),
        };
      }}
    >
      <>
        <Field label="Code">
          <input
            name="code"
            defaultValue={initial?.code ?? ""}
            required
            placeholder={kind === "supplier" ? "SUP-001" : "CUS-001"}
          />
        </Field>
        <Field label="Email">
          <input
            name="email"
            type="email"
            defaultValue={initial?.email ?? ""}
          />
        </Field>
        <Field label="Phone">
          <input name="phone" defaultValue={initial?.phone ?? ""} />
        </Field>
        <Field label="Address">
          <input name="address" defaultValue={initial?.address ?? ""} />
        </Field>
        <div className="span-2">
          <Field label="Notes">
            <textarea name="notes" defaultValue={initial?.notes ?? ""} />
          </Field>
        </div>
      </>
    </RecordEditor>
  );
}
