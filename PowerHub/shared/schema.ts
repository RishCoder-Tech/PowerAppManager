import { sql } from "drizzle-orm";
import { pgTable, text, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Power App schema
export const powerApps = pgTable("power_apps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  owner: text("owner").notNull(),
  devEnvironment: text("dev_environment").notNull(),
  qaEnvironment: text("qa_environment").notNull(),
  prodEnvironment: text("prod_environment").notNull(),
  pii: text("pii").notNull(), // Yes/No/Unknown
  dataSource: text("data_source").notNull(),
  status: text("status").notNull(), // Pending/Approved/InDev/InProd
  premiumLicense: text("premium_license").notNull(), // Yes/No/Unknown
});

export const insertPowerAppSchema = createInsertSchema(powerApps).omit({
  id: true,
});

export type InsertPowerApp = z.infer<typeof insertPowerAppSchema>;
export type PowerApp = typeof powerApps.$inferSelect;

// Validation schemas for specific fields
export const piiSchema = z.enum(["Yes", "No", "Unknown"]);
export const statusSchema = z.enum(["Pending", "Approved", "InDev", "InProd"]);
export const premiumLicenseSchema = z.enum(["Yes", "No", "Unknown"]);

export type PIIStatus = z.infer<typeof piiSchema>;
export type AppStatus = z.infer<typeof statusSchema>;
export type PremiumLicenseStatus = z.infer<typeof premiumLicenseSchema>;
