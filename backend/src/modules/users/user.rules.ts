export const accountRoles = ["admin", "manager", "clerk"] as const;
export function normalizeAccountId(value: unknown): string {
  if (typeof value !== "string" || !/^[a-fA-F0-9]{24}$/.test(value))
    throw new Error("Invalid account ID");
  return value.toLowerCase();
}
export function isArgon2idHash(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 512 &&
    /^\$argon2id\$v=19\$m=[1-9]\d*,t=[1-9]\d*,p=[1-9]\d*\$[A-Za-z0-9+/]{11,}\$[A-Za-z0-9+/]{22,}$/.test(
      value,
    )
  );
}
