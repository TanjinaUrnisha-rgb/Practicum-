import type express from "express";
import { z } from "zod";
import { success } from "../shared/http/api-response.js";
import { actor } from "../shared/http/route-input.js";
import type { createReports } from "../modules/reports/reports.service.js";

export function registerWorkspaceRoutes(
  app: express.Express,
  reports: ReturnType<typeof createReports>,
) {
  app.get("/api/v1/workspace", async (_req, res) =>
    res.json(success(await reports.workspace(actor(res)))),
  );
  for (const resource of [
    "products",
    "categories",
    "parties",
    "documents",
    "movements",
    "invoices",
    "staff",
  ] as const) {
    app.get("/api/v1/" + resource, async (req, res) => {
      const query = z
        .object({
          q: z.string().trim().max(100).optional(),
          status: z.string().max(40).optional(),
          kind: z.string().max(40).optional(),
          page: z.coerce.number().int().min(1).max(100000).default(1),
          pageSize: z.coerce.number().int().min(1).max(100).default(20),
        })
        .strict()
        .parse(req.query);
      const workspace = await reports.workspace(actor(res));
      const rows = (
        workspace[resource] as Array<
          Partial<
            Record<
              | "name"
              | "sku"
              | "number"
              | "code"
              | "partyName"
              | "status"
              | "kind",
              string
            >
          >
        >
      ).filter(
        (row) =>
          (!query.status || row.status === query.status) &&
          (!query.kind || row.kind === query.kind) &&
          (!query.q ||
            [row.name, row.sku, row.number, row.code, row.partyName]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(query.q.toLowerCase())),
      );
      res.json(
        success({
          items: rows.slice(
            (query.page - 1) * query.pageSize,
            query.page * query.pageSize,
          ),
          total: rows.length,
          page: query.page,
          pageSize: query.pageSize,
        }),
      );
    });
  }
}
