import type { Express } from "express";
import { createServer, type Server } from "http";
import initStorage from "./storage";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  const storage = await initStorage();
  // health
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // debug: show loaded Blazor config and connection string (masked)
  app.get("/api/debug/config", (_req, res) => {
    const mask = (s?: string) => {
      if (!s) return null;
      try {
        return s.replace(/(password\s*=\s*)([^;]+)/i, "$1****");
      } catch (err) {
        return "(unable to mask)";
      }
    };

    let blazor: any = null;
    try {
      blazor = process.env.BLAZOR_APPSETTINGS ? JSON.parse(process.env.BLAZOR_APPSETTINGS) : null;
    } catch (err) {
      blazor = { error: "invalid BLAZOR_APPSETTINGS" };
    }

    res.json({
      sqlserver_connection_string: mask(process.env.SQLSERVER_CONNECTION_STRING),
      database_url: process.env.DATABASE_URL ? "(present)" : null,
      blazor_appsettings: blazor,
    });
  });

  // list power apps
  app.get("/api/powerapps", async (_req, res, next) => {
    try {
      const items = await storage.getAllPowerApps();
      res.json(items);
    } catch (err) {
      next(err);
    }
  });

  // get single
  app.get("/api/powerapps/:id", async (req, res, next) => {
    try {
      const id = req.params.id;
      const item = await storage.getPowerApp(id);
      if (!item) return res.status(404).json({ message: "not found" });
      res.json(item);
    } catch (err) {
      next(err);
    }
  });

  const createSchema = z.object({
    title: z.string(),
    owner: z.string(),
    devEnvironment: z.string(),
    qaEnvironment: z.string(),
    prodEnvironment: z.string(),
    pii: z.union([z.string(), z.boolean()]),
    dataSource: z.string(),
    status: z.string(),
    premiumLicense: z.union([z.string(), z.boolean()]),
  });

  // create
  app.post("/api/powerapps", async (req, res, next) => {
    try {
      const parsed = createSchema.parse(req.body);

      // normalize PII and premiumLicense to 'Yes'|'No'|'Unknown'
      const normBool = (v: any) => {
        if (v === true || v === 'true' || v === 'True' || v === 1 || v === '1') return 'Yes';
        if (v === false || v === 'false' || v === 'False' || v === 0 || v === '0') return 'No';
        if (typeof v === 'string' && /yes|no|unknown/i.test(v)) return v[0].toUpperCase() + v.slice(1).toLowerCase();
        return 'Unknown';
      };

      const toInsert = {
        title: parsed.title,
        owner: parsed.owner,
        devEnvironment: parsed.devEnvironment,
        qaEnvironment: parsed.qaEnvironment,
        prodEnvironment: parsed.prodEnvironment,
        pii: normBool(parsed.pii),
        dataSource: parsed.dataSource,
        status: parsed.status,
        premiumLicense: normBool(parsed.premiumLicense),
      };

      const created = await storage.createPowerApp(toInsert as any);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  // update
  app.put("/api/powerapps/:id", async (req, res, next) => {
    try {
      const id = req.params.id;
      const body = req.body || {};
      const normBool = (v: any) => {
        if (v === true || v === 'true' || v === 'True' || v === 1 || v === '1') return 'Yes';
        if (v === false || v === 'false' || v === 'False' || v === 0 || v === '0') return 'No';
        if (typeof v === 'string' && /yes|no|unknown/i.test(v)) return v[0].toUpperCase() + v.slice(1).toLowerCase();
        return undefined;
      };

      const updateData: any = {};
      for (const k of Object.keys(body)) {
        if (k === 'pii' || k === 'premiumLicense') {
          const v = normBool(body[k]);
          if (v !== undefined) updateData[k] = v;
        } else if (k === 'prodEnvironment') {
          updateData['prodEnvironment'] = body[k];
        } else {
          updateData[k] = body[k];
        }
      }

      const updated = await storage.updatePowerApp(id, updateData);
      if (!updated) return res.status(404).json({ message: "not found" });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  // delete
  app.delete("/api/powerapps/:id", async (req, res, next) => {
    try {
      const id = req.params.id;
      const ok = await storage.deletePowerApp(id);
      res.json({ success: ok });
    } catch (err) {
      next(err);
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
