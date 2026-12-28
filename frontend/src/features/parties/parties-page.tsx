import { useApp } from "../../app/workspace-provider";
import { RecordList } from "../../shared/ui/record-list";
import { money } from "../../shared/ui/primitives";
import type { Party } from "../../shared/http/contracts";
import { PartyEditor } from "./party-editor";
export function PartiesPage({ kind }: { kind: "supplier" | "customer" }) {
  const { data, manager } = useApp();
  const title = kind === "supplier" ? "Suppliers" : "Customers";
  const records = data.parties.filter((p) => p.kind === kind);
  const columns = [
    {
      title: "Contact",
      render: (r: Party) => (
        <>
          {r.email || "—"}
          <small className="block muted">{r.phone}</small>
        </>
      ),
    },
    { title: "Address", render: (r: Party) => r.address || "—" },
    {
      title: "Document history",
      render: (r: Party) =>
        data.documents.filter((d) => d.partyId === r.id).length,
    },
    ...(manager
      ? [
          {
            title: "Net due / credit",
            render: (r: Party) =>
              money(
                data.balances
                  .filter((b) =>
                    data.documents.some(
                      (d) => d.id === b.id && d.partyId === r.id,
                    ),
                  )
                  .reduce((s, b) => s + b.balanceMinor, 0),
              ),
          },
        ]
      : []),
  ];
  return (
    <RecordList
      key={kind}
      kind={kind}
      title={title}
      description={
        "Keep your " +
        title.toLowerCase() +
        " and their business history together."
      }
      records={records}
      subtitle={(r) => r.code ?? r.email}
      allowed={kind === "customer" || manager}
      columns={columns}
      editor={(record, onClose) => (
        <PartyEditor kind={kind} record={record} onClose={onClose} />
      )}
    />
  );
}
