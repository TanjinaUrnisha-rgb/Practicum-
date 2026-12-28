import express from "express";
import { success } from "../../shared/http/api-response.js";
import { actor, requestId } from "../../shared/http/route-input.js";
import { idSchema, requireAdmin } from "../../shared/values.js";
import { registerMasterSave } from "../../shared/http/master-routes.js";
import type { createProducts } from "./products.service.js";
import type { createCategories } from "./categories.service.js";
import type { createProductImport } from "./product-import.js";
import type { createMedia } from "../media/media.service.js";

export function registerProductImageRoutes(
  app: express.Express,
  media: ReturnType<typeof createMedia>,
) {
  app.post(
    "/api/v1/products/:id/images",
    express.raw({
      type: ["image/jpeg", "image/png", "image/webp"],
      limit: "5mb",
    }),
    async (req, res) =>
      res.json(
        success(
          await media.upload(
            actor(res),
            requestId(req),
            idSchema.parse(req.params.id),
            req.body,
          ),
        ),
      ),
  );
  app.get("/api/v1/images/:id", async (req, res) => {
    const image = await media.read(idSchema.parse(req.params.id));
    res
      .type(image.mime)
      .set("Content-Security-Policy", "default-src 'none'; sandbox")
      .send(Buffer.from(image.bytes, "base64"));
  });
}

export function registerProductRoutes(
  app: express.Express,
  products: ReturnType<typeof createProducts>,
  categories: ReturnType<typeof createCategories>,
  productImport: ReturnType<typeof createProductImport>,
  media: ReturnType<typeof createMedia>,
) {
  app.patch("/api/v1/products/:id/images/:imageId", async (req, res) =>
    res.json(
      success(
        await media.edit(
          actor(res),
          requestId(req),
          idSchema.parse(req.params.id),
          idSchema.parse(req.params.imageId),
          req.body,
        ),
      ),
    ),
  );
  registerMasterSave(app, "products", products.product);
  registerMasterSave(app, "categories", categories.category);
  app.post("/api/v1/imports/products/preview", async (req, res) => {
    requireAdmin(actor(res));
    res.json(success(await productImport.previewImport(req.body)));
  });
  app.post("/api/v1/imports/products/commit", async (req, res) =>
    res.json(
      success(
        await productImport.importProducts(
          actor(res),
          requestId(req),
          req.body,
        ),
      ),
    ),
  );
}
