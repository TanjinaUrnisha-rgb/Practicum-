import type express from "express";
import { registerMasterSave } from "../../shared/http/master-routes.js";
import type { createParties } from "./parties.service.js";

export function registerPartyRoutes(
  app: express.Express,
  parties: ReturnType<typeof createParties>,
) {
  registerMasterSave(app, "parties", parties.party);
}
