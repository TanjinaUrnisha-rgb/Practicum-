import type express from "express";
import type { Actor } from "../domain.js";
import { idSchema } from "../values.js";
import { actor, envelope, requestId } from "./route-input.js";
import { success } from "./api-response.js";
export function registerMasterSave(
  app: express.Express,
  resource: string,
  save: (
    actor: Actor,
    key: string,
    data: unknown,
    id: string | undefined,
    revision: number,
  ) => Promise<unknown>,
) {
  const handler = async (req: express.Request, res: express.Response) => {
    const body = envelope.parse(req.body);
    const id = req.params.id ? idSchema.parse(req.params.id) : undefined;
    res.json(
      success(
        await save(actor(res), requestId(req), body.data, id, body.revision),
      ),
    );
  };
  app.post("/api/v1/" + resource, handler);
  app.put("/api/v1/" + resource + "/:id", handler);
}
