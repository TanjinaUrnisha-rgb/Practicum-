import argon2 from "argon2";
import { isArgon2idHash } from "../users/user.rules.js";
import { requirePassword } from "./password.rules.js";
const options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
};
// Bound resource use even if many distinct client addresses submit in parallel.
let active = 0;
export class PasswordBusyError extends Error {}
async function limited<T>(work: () => Promise<T>): Promise<T> {
  if (active >= 4) throw new PasswordBusyError("Credential service busy");
  active++;
  try {
    return await work();
  } finally {
    active--;
  }
}
export const passwordService = {
  hash(password: string) {
    return limited(() => argon2.hash(requirePassword(password), options));
  },
  async verify(hash: string, password: string) {
    if (!isArgon2idHash(hash)) return false;
    const costs = /\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(hash);
    if (
      !costs ||
      Number(costs[1]) > 131072 ||
      Number(costs[2]) > 6 ||
      Number(costs[3]) > 4
    )
      return false;
    return limited(() => argon2.verify(hash, requirePassword(password)));
  },
};
