import type express from "express";
import { z } from "zod";
import type { Actor } from "../domain.js";
export const actor = (res: express.Response) => res.locals.actor as Actor;
export const requestId = (req: express.Request) =>
  z.string().uuid().parse(req.headers["idempotency-key"]);
export const envelope = z
  .object({
    data: z.unknown(),
    revision: z.number().int().nonnegative().default(0),
  })
  .strict();
