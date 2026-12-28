import type { Actor, User } from "../../shared/domain.js";
import { passwordService } from "./password.service.js";

export const safeUser = (user: User): Actor => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  credentialVersion: user.credentialVersion,
});

export async function passwordMatches(hash: string, password: string) {
  try {
    return await passwordService.verify(hash, password);
  } catch {
    return false;
  }
}
