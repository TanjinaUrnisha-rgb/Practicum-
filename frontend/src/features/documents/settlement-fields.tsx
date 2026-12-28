import type { Balance, Doc } from "../../shared/http/contracts";
import { Field, money } from "../../shared/ui/primitives";

interface SettlementFieldsProps {
  sourceId: string;
  balance?: Balance;
  record?: Doc;
  manager: boolean;
}

function getPaymentDirection(record?: Doc, balance?: Balance) {
  if (record?.direction != null) return record.direction;
  if (!balance) return "incoming";
  if (balance.balanceMinor >= 0) return balance.normalDirection;
  return balance.normalDirection === "incoming" ? "outgoing" : "incoming";
}

export function SettlementFields({
  sourceId,
  balance,
  record,
  manager,
}: SettlementFieldsProps) {
  const amountMinor =
    record?.amountMinor || (balance ? Math.abs(balance.balanceMinor) : null);
  const amount = amountMinor === null ? "" : amountMinor / 100;
  const direction = getPaymentDirection(record, balance);

  return (
    <>
      <div className="span-2 notice">
        {balance
          ? `Outstanding: ${money(balance.balanceMinor)}${balance.balanceMinor < 0 ? " — refund obligation" : ""}`
          : "Select the sale or receipt being settled."}
      </div>
      <Field label="Amount (BDT)">
        <input
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          defaultValue={amount}
          key={sourceId}
          required
        />
      </Field>
      <Field label="Direction">
        <select name="direction" key={sourceId} defaultValue={direction}>
          <option value="incoming">Incoming</option>
          {manager && <option value="outgoing">Outgoing</option>}
        </select>
      </Field>
      <Field label="Method">
        <select name="method" defaultValue={record?.method ?? "cash"}>
          <option value="cash">Cash</option>
          <option value="bank">Bank</option>
          <option value="reference">Payment reference</option>
        </select>
      </Field>
      <Field label="Reference">
        <input
          name="paymentReference"
          defaultValue={record?.paymentReference ?? ""}
        />
      </Field>
    </>
  );
}
