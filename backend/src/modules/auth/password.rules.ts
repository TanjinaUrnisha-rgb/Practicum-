import { ApiError } from "../../shared/errors/application-error.js";
export function requirePassword(value: unknown): string {
  if (
    typeof value !== "string" ||
    [...value].length < 12 ||
    Buffer.byteLength(value, "utf8") > 256 ||
    /\u0000/.test(value)
  )
    throw new ApiError(
      400,
      "PASSWORD_POLICY",
      "Use a password of at least 12 characters and at most 256 bytes.",
    );
  return value;
}
