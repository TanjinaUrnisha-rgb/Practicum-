import { useState, type ReactNode } from "react";
import { Badge, Empty, Icon, Pager, Table } from "./primitives";
import type { EditableRecord } from "./record-editor";
export function RecordList<T extends EditableRecord>({
  kind,
  title,
  description,
  records,
  allowed,
  columns,
  subtitle,
  notice,
  editor,
}: {
  kind: string;
  title: string;
  description: string;
  records: T[];
  allowed: boolean;
  columns: { title: string; render: (record: T) => ReactNode }[];
  subtitle?: (record: T) => string;
  notice?: ReactNode;
  editor: (record: T | undefined, onClose: () => void) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<T | true | null>(null);
  const searchText = query.toLowerCase();
  const rows = records.filter((record) =>
    (record.name + " " + (subtitle?.(record) ?? ""))
      .toLowerCase()
      .includes(searchText),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Good records make good business</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {allowed && (
          <button className="btn primary" onClick={() => setEdit(true)}>
            <Icon name="plus" size={18} />
            New {kind}
          </button>
        )}
      </div>
      {notice}
      <section className="panel">
        <div className="panel-toolbar">
          <div className="search-input">
            <Icon name="search" size={18} />
            <input
              aria-label={"Search " + title.toLowerCase()}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={"Search " + title.toLowerCase() + "…"}
            />
          </div>
          <span className="toolbar-note">
            Archive used records to preserve their history.
          </span>
        </div>
        <Table
          label={title}
          rows={rows.slice((page - 1) * 10, page * 10)}
          columns={[
            {
              title: "Name",
              render: (r) => (
                <div className="person-cell">
                  <div className="avatar">{r.name.slice(0, 1)}</div>
                  <div>
                    <strong>{r.name}</strong>
                    <small className="block muted">{subtitle?.(r)}</small>
                  </div>
                </div>
              ),
            },
            ...columns,
            { title: "Status", render: (r) => <Badge value={r.status} /> },
            {
              title: "",
              render: (r) =>
                allowed && (
                  <button className="btn small" onClick={() => setEdit(r)}>
                    Edit
                  </button>
                ),
            },
          ]}
          empty={
            <Empty
              title={"No " + title.toLowerCase() + " found"}
              description="Create a record or adjust your search."
            />
          }
        />
        <Pager page={page} total={rows.length} onPage={setPage} />
      </section>
      {edit && editor(edit === true ? undefined : edit, () => setEdit(null))}
    </>
  );
}
