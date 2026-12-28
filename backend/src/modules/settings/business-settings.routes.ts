import type express from "express";
import { actor, requestId, envelope } from "../../shared/http/route-input.js";
import { success } from "../../shared/http/api-response.js";
import type { createBusinessSettings } from "./business-settings.service.js";

export function registerBusinessSettingsRoutes(
  app: express.Express,
  settings: ReturnType<typeof createBusinessSettings>,
) {
  app.put("/api/v1/settings/business", async (req, res) => {
    const b = envelope.parse(req.body);
    res.json(
      success(
        await settings.settings(actor(res), requestId(req), b.data, b.revision),
      ),
    );
  });
}
