import { type User, type InsertUser, type PowerApp, type InsertPowerApp, users, powerApps } from "@shared/schema";
import loadBlazorAppSettings from "./loadBlazorConfig";

// Ensure Blazor appsettings are loaded at module import time so storage
// initialization sees the same env vars even if modules are imported in a
// different order.
try {
  loadBlazorAppSettings();
} catch (err) {
  // non-fatal
}
console.log("[storage module] after loadBlazorAppSettings, SQLSERVER_CONNECTION_STRING=", process.env.SQLSERVER_CONNECTION_STRING ? process.env.SQLSERVER_CONNECTION_STRING.replace(/(password\s*=\s*)([^;]+)/i,'$1****') : null);
import { randomUUID } from "crypto";

// Storage interface
export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Power App methods
  getAllPowerApps(): Promise<PowerApp[]>;
  getPowerApp(id: string): Promise<PowerApp | undefined>;
  createPowerApp(app: InsertPowerApp): Promise<PowerApp>;
  updatePowerApp(id: string, app: Partial<InsertPowerApp>): Promise<PowerApp | undefined>;
  deletePowerApp(id: string): Promise<boolean>;
}

// Memory-based fallback implementation
export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private powerApps: Map<string, PowerApp>;

  constructor() {
    this.users = new Map();
    this.powerApps = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find((user) => user.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id } as any;
    this.users.set(id, user);
    return user;
  }

  // Power App methods
  async getAllPowerApps(): Promise<PowerApp[]> {
    return Array.from(this.powerApps.values());
  }

  async getPowerApp(id: string): Promise<PowerApp | undefined> {
    return this.powerApps.get(id);
  }

  async createPowerApp(insertApp: InsertPowerApp): Promise<PowerApp> {
    const id = randomUUID();
    const app: PowerApp = { ...insertApp, id } as any;
    this.powerApps.set(id, app);
    return app;
  }

  async updatePowerApp(id: string, updateData: Partial<InsertPowerApp>): Promise<PowerApp | undefined> {
    const existingApp = this.powerApps.get(id);
    if (!existingApp) return undefined;

    const updatedApp: PowerApp = { ...existingApp, ...updateData } as any;
    this.powerApps.set(id, updatedApp);
    return updatedApp;
  }

  async deletePowerApp(id: string): Promise<boolean> {
    return this.powerApps.delete(id);
  }
}

// Postgres-backed storage using drizzle-orm
let PostgresStorage: any;
let SqlServerStorage: any;

export async function initStorage(): Promise<IStorage> {
  console.log("[initStorage] Starting storage initialization. Checking environment for SQLSERVER_CONNECTION_STRING and DATABASE_URL...");

  // If SQLSERVER_CONNECTION_STRING isn't present yet, attempt to load Blazor appsettings now
  if (!process.env.SQLSERVER_CONNECTION_STRING) {
    try {
      console.log("[initStorage] SQLSERVER_CONNECTION_STRING not set; attempting to load Blazor appsettings now...");
      loadBlazorAppSettings();
      console.log("[initStorage] after loader, SQLSERVER_CONNECTION_STRING=", process.env.SQLSERVER_CONNECTION_STRING ? process.env.SQLSERVER_CONNECTION_STRING.replace(/(password\s*=\s*)([^;]+)/i,'$1****') : null);
    } catch (err) {
      console.error("[initStorage] loader attempt failed:", (err as any)?.message || err);
    }
  }
  // Prefer SQL Server when configured
  if (process.env.SQLSERVER_CONNECTION_STRING) {
    try {
      console.log("[initStorage] SQLSERVER_CONNECTION_STRING present, attempting to load mssql and connect...");
      // @ts-ignore - dynamic import to avoid hard dependency during dev if not used
      const mssqlModule = await import("mssql");
      const mssql = (mssqlModule && (mssqlModule.default ?? mssqlModule)) as any;

      let pool: any;
      const rawCs = String(process.env.SQLSERVER_CONNECTION_STRING || "");

      // helper: parse connection string into map
      const parseCs = (cs: string) => {
        const parts = cs.split(";").map((p) => p.trim()).filter(Boolean);
        const map: Record<string, string> = {};
        for (const p of parts) {
          const idx = p.indexOf("=");
          if (idx === -1) continue;
          const k = p.slice(0, idx).trim();
          const v = p.slice(idx + 1).trim();
          map[k.toLowerCase()] = v;
        }
        return map;
      };

      const csMap = parseCs(rawCs);

      // If the connection string indicates Azure AD password auth, create tedious-style config
      const authVal = (csMap['authentication'] || '').toLowerCase();
      if (authVal.includes('active directory') && authVal.includes('password')) {
        const server = csMap['server'] || csMap['data source'] || csMap['address'] || csMap['host'] || '';
        const database = csMap['initial catalog'] || csMap['database'] || '';
        const user = csMap['user id'] || csMap['userid'] || csMap['uid'] || csMap['user'] || '';
        const password = csMap['password'] || '';
        const encrypt = (csMap['encrypt'] || 'true').toLowerCase() === 'true';

        const config: any = {
          server,
          options: {
            encrypt,
            database,
          },
          authentication: {
            type: 'azure-active-directory-password',
            options: {
              userName: user,
              password,
            },
          },
        };

        if (mssql.ConnectionPool) {
          pool = await new mssql.ConnectionPool(config).connect();
        } else if (typeof mssql.connect === 'function') {
          // some mssql wrappers accept a config object
          pool = await mssql.connect(config);
        } else {
          throw new Error('mssql module does not expose connect() or ConnectionPool');
        }
      } else {
        // fallback: pass raw connection string
        if (typeof mssql.connect === "function") {
          pool = await mssql.connect(rawCs);
        } else if (mssql.ConnectionPool) {
          pool = await new mssql.ConnectionPool(rawCs).connect();
        } else {
          throw new Error("mssql module does not expose connect() or ConnectionPool");
        }
      }

      console.log("[initStorage] Connected to SQL Server successfully.");

      SqlServerStorage = class {
        pool: any;
        constructor(pool: any) {
          this.pool = pool;
        }

        async querySingle(query: string, params: Record<string, any> = {}) {
          const request = this.pool.request();
          for (const [key, val] of Object.entries(params)) {
            request.input(key, val);
          }
          const result = await request.query(query);
          return result.recordset;
        }

        async getUser(id: string) {
          const rows = await this.querySingle(`SELECT TOP(1) * FROM users WHERE id = @id`, { id });
          return rows[0];
        }

        async getUserByUsername(username: string) {
          const rows = await this.querySingle(`SELECT TOP(1) * FROM users WHERE username = @username`, { username });
          return rows[0];
        }

        async createUser(insertUser: InsertUser) {
          const id = randomUUID();
          await this.pool.request()
            .input('id', id)
            .input('username', insertUser.username)
            .input('password', insertUser.password)
            .query(`INSERT INTO users (id, username, password) VALUES (@id, @username, @password)`);
          return { ...insertUser, id } as any;
        }

        async getAllPowerApps() {
            const rows = await this.querySingle(`SELECT * FROM AppManagement.App`);
            return (rows || []).map((r: any) => ({
              id: String(r.Id),
              title: r.Title,
              owner: r.Owner,
              devEnvironment: r.DevEnvironment,
              qaEnvironment: r.QAEnvironment,
              prodEnvironment: r.ProductionEnvironment,
              pii: (r.PII === true || r.PII === 'True' || r.PII === 1) ? 'Yes' : (r.PII === false || r.PII === 'False' ? 'No' : 'Unknown'),
              dataSource: r.DataSource,
              status: r.Status,
              premiumLicense: (r.PremiumLicense === true || r.PremiumLicense === 'True' || r.PremiumLicense === 1) ? 'Yes' : (r.PremiumLicense === false || r.PremiumLicense === 'False' ? 'No' : 'Unknown'),
            }));
        }

        async getPowerApp(id: string) {
            const rows = await this.querySingle(`SELECT TOP(1) * FROM AppManagement.App WHERE Id = @id`, { id });
            const r = rows[0];
            if (!r) return undefined;
            return {
              id: String(r.Id),
              title: r.Title,
              owner: r.Owner,
              devEnvironment: r.DevEnvironment,
              qaEnvironment: r.QAEnvironment,
              prodEnvironment: r.ProductionEnvironment,
              pii: (r.PII === true || r.PII === 'True' || r.PII === 1) ? 'Yes' : (r.PII === false || r.PII === 'False' ? 'No' : 'Unknown'),
              dataSource: r.DataSource,
              status: r.Status,
              premiumLicense: (r.PremiumLicense === true || r.PremiumLicense === 'True' || r.PremiumLicense === 1) ? 'Yes' : (r.PremiumLicense === false || r.PremiumLicense === 'False' ? 'No' : 'Unknown'),
            };
        }

        async createPowerApp(insertApp: InsertPowerApp) {
            // Insert into AppManagement.App and return the created row with Id
            // First, detect whether the Id column is an IDENTITY. If it is, we can insert without Id.
            // Otherwise we must generate an Id according to the column type.
            const idIdentityRes = await this.pool.request().query("SELECT COLUMNPROPERTY(object_id('AppManagement.App'),'Id','IsIdentity') AS IsIdentity");
            const isIdentity = idIdentityRes && idIdentityRes.recordset && idIdentityRes.recordset[0] && idIdentityRes.recordset[0].IsIdentity === 1;

            // prepare common inputs
            const req = this.pool.request();
            req.input('title', insertApp.title);
            req.input('owner', insertApp.owner);
            req.input('devEnvironment', insertApp.devEnvironment);
            req.input('qaEnvironment', insertApp.qaEnvironment);
            req.input('productionEnvironment', insertApp.prodEnvironment);
            // convert Yes/No/Unknown to bit where possible
            const piiBit = insertApp.pii === 'Yes' ? 1 : (insertApp.pii === 'No' ? 0 : null);
            const premiumBit = insertApp.premiumLicense === 'Yes' ? 1 : (insertApp.premiumLicense === 'No' ? 0 : null);
            req.input('pii', piiBit);
            req.input('dataSource', insertApp.dataSource);
            req.input('status', insertApp.status);
            req.input('premiumLicense', premiumBit);

            if (isIdentity) {
              const insertSql = `INSERT INTO AppManagement.App (Title, Owner, DevEnvironment, QAEnvironment, ProductionEnvironment, PII, DataSource, Status, PremiumLicense)
                OUTPUT INSERTED.Id, INSERTED.Title, INSERTED.Owner, INSERTED.DevEnvironment, INSERTED.QAEnvironment, INSERTED.ProductionEnvironment, INSERTED.PII, INSERTED.DataSource, INSERTED.Status, INSERTED.PremiumLicense
                VALUES (@title, @owner, @devEnvironment, @qaEnvironment, @productionEnvironment, @pii, @dataSource, @status, @premiumLicense)`;

              const result = await req.query(insertSql);
              const created = result.recordset && result.recordset[0];
              return created ? {
                id: String(created.Id),
                title: created.Title,
                owner: created.Owner,
                devEnvironment: created.DevEnvironment,
                qaEnvironment: created.QAEnvironment,
                prodEnvironment: created.ProductionEnvironment,
                pii: (created.PII === true || created.PII === 1) ? 'Yes' : (created.PII === false || created.PII === 0 ? 'No' : 'Unknown'),
                dataSource: created.DataSource,
                status: created.Status,
                premiumLicense: (created.PremiumLicense === true || created.PremiumLicense === 1) ? 'Yes' : (created.PremiumLicense === false || created.PremiumLicense === 0 ? 'No' : 'Unknown'),
              } as any : { ...insertApp } as any;
            }

            // If not identity, determine Id column data type so we can generate an Id
            const colTypeRes = await this.pool.request()
              .query("SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='AppManagement' AND TABLE_NAME='App' AND COLUMN_NAME='Id'");
            const colType = colTypeRes && colTypeRes.recordset && colTypeRes.recordset[0] && (colTypeRes.recordset[0].DATA_TYPE || '').toLowerCase();

            let generatedId: any = undefined;
            if (['uniqueidentifier', 'nvarchar', 'varchar', 'char', 'nchar', 'text'].includes(colType)) {
              // generate a GUID
              generatedId = randomUUID();
            } else if (['int', 'bigint', 'smallint', 'tinyint', 'decimal', 'numeric'].includes(colType)) {
              // compute next numeric id (simple approach)
              const maxRes = await this.pool.request().query('SELECT ISNULL(MAX(Id),0)+1 AS NextId FROM AppManagement.App');
              generatedId = maxRes && maxRes.recordset && maxRes.recordset[0] && maxRes.recordset[0].NextId;
            } else {
              // fallback to GUID
              generatedId = randomUUID();
            }

            // include Id and perform insert
            req.input('id', generatedId as any);
            const insertSql2 = `INSERT INTO AppManagement.App (Id, Title, Owner, DevEnvironment, QAEnvironment, ProductionEnvironment, PII, DataSource, Status, PremiumLicense)
              OUTPUT INSERTED.Id, INSERTED.Title, INSERTED.Owner, INSERTED.DevEnvironment, INSERTED.QAEnvironment, INSERTED.ProductionEnvironment, INSERTED.PII, INSERTED.DataSource, INSERTED.Status, INSERTED.PremiumLicense
              VALUES (@id, @title, @owner, @devEnvironment, @qaEnvironment, @productionEnvironment, @pii, @dataSource, @status, @premiumLicense)`;

            const result2 = await req.query(insertSql2);
            const created2 = result2.recordset && result2.recordset[0];
            return created2 ? {
              id: String(created2.Id),
              title: created2.Title,
              owner: created2.Owner,
              devEnvironment: created2.DevEnvironment,
              qaEnvironment: created2.QAEnvironment,
              prodEnvironment: created2.ProductionEnvironment,
              pii: (created2.PII === true || created2.PII === 1) ? 'Yes' : (created2.PII === false || created2.PII === 0 ? 'No' : 'Unknown'),
              dataSource: created2.DataSource,
              status: created2.Status,
              premiumLicense: (created2.PremiumLicense === true || created2.PremiumLicense === 1) ? 'Yes' : (created2.PremiumLicense === false || created2.PremiumLicense === 0 ? 'No' : 'Unknown'),
            } as any : { ...insertApp, id: String(generatedId) } as any;
        }

        async updatePowerApp(id: string, updateData: Partial<InsertPowerApp>) {
            const sets: string[] = [];
            const req = this.pool.request();
            req.input('id', id);
            for (const [key, value] of Object.entries(updateData)) {
              let col = key;
              if (key === 'devEnvironment') col = 'DevEnvironment';
              else if (key === 'qaEnvironment') col = 'QAEnvironment';
              else if (key === 'prodEnvironment') col = 'ProductionEnvironment';
              else if (key === 'dataSource') col = 'DataSource';
              else if (key === 'premiumLicense') col = 'PremiumLicense';
              else if (key === 'pii') col = 'PII';

              const param = `p_${key}`;
              sets.push(`${col} = @${param}`);
              // map Yes/No to bits for boolean columns
              if ((key === 'pii' || key === 'premiumLicense') && typeof value === 'string') {
                const bit = value === 'Yes' ? 1 : (value === 'No' ? 0 : null);
                req.input(param, bit as any);
              } else {
                req.input(param, value as any);
              }
            }

            if (sets.length === 0) return this.getPowerApp(id);

            await req.query(`UPDATE AppManagement.App SET ${sets.join(', ')} WHERE Id = @id`);
            return this.getPowerApp(id);
        }

        async deletePowerApp(id: string) {
            const result = await this.pool.request().input('id', id).query(`DELETE FROM AppManagement.App WHERE Id = @id`);
            return result.rowsAffected && result.rowsAffected.length > 0 && result.rowsAffected[0] > 0;
        }
      };

  return new SqlServerStorage(pool);
    } catch (err) {
      console.error("[initStorage] Failed to initialize SQL Server storage:", (err as any)?.message || err);
      // fall through to postgres or memory
    }
  }

  // Next, if DATABASE_URL is set, use Postgres (drizzle)
  if (process.env.DATABASE_URL) {
    try {
      console.log("[initStorage] DATABASE_URL present, attempting Postgres (drizzle) connection...");
      // @ts-ignore
      const { drizzle } = await import("drizzle-orm/node-postgres");
      // @ts-ignore
      const { Pool } = await import("pg");
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      const db = drizzle(pool);

      console.log("[initStorage] Connected to Postgres successfully.");

      PostgresStorage = class {
          async getUser(id: string) {
            // @ts-ignore - drizzle typings mismatch in this environment
            const row = await db.select().from(users).where(users.id.eq(id));
            return row[0];
          }

        async getUserByUsername(username: string) {
          // @ts-ignore - drizzle typings mismatch in this environment
          const row = await db.select().from(users).where(users.username.eq(username));
          return row[0];
        }

        async createUser(insertUser: InsertUser) {
          const [created] = await db.insert(users).values(insertUser).returning();
          return created;
        }

        async getAllPowerApps() {
          return db.select().from(powerApps);
        }

        async getPowerApp(id: string) {
          // @ts-ignore - drizzle typings mismatch in this environment
          const row = await db.select().from(powerApps).where(powerApps.id.eq(id));
          return row[0];
        }

        async createPowerApp(insertApp: InsertPowerApp) {
          // @ts-ignore - drizzle typings mismatch in this environment
          const [created] = await db.insert(powerApps).values(insertApp).returning();
          return created;
        }

        async updatePowerApp(id: string, updateData: Partial<InsertPowerApp>) {
          // @ts-ignore - drizzle typings mismatch in this environment
          const [updated] = await db.update(powerApps).set(updateData).where(powerApps.id.eq(id)).returning();
          return updated;
        }

        async deletePowerApp(id: string) {
          // @ts-ignore - drizzle typings mismatch in this environment
          const result = await db.delete(powerApps).where(powerApps.id.eq(id));
          // @ts-ignore - adapt to query result shape
          return result.length > 0;
        }
      };

      return new PostgresStorage();
    } catch (err) {
      // fall through to memory
    }
  }

  // Otherwise use in-memory
  return new MemStorage();
}

export default initStorage;
