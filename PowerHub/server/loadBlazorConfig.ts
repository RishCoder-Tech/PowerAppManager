import fs from "fs";
import path from "path";

// ESM: derive directory of this module from import.meta.url (safe replacement for __dirname)
const moduleDir = (() => {
  try {
    return path.dirname(new URL(import.meta.url).pathname.replace(/^\//, process.platform === 'win32' ? '' : '/'));
  } catch (err) {
    return path.resolve(".");
  }
})();

function tryReadJson(filePath: string) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    return undefined;
  }
}

function maskConnectionString(cs: string) {
  try {
    // naive masking: replace password=...; or Password=...; case-insensitive
    return cs.replace(/(password\s*=\s*)([^;]+)/i, "$1****");
  } catch (err) {
    return "(unable to mask)";
  }
}

// Search upward from current directory to locate the Blazor project folder that contains appsettings.json
function findBlazorAppSettings(startDir: string) {
  let dir = startDir;
  // First, try the workspace-level BlazorAppCopilotTest/appsettings.json
  try {
    const candidateRoot = path.resolve(moduleDir, "..", "..", "..", "BlazorAppCopilotTest", "appsettings.json");
    if (fs.existsSync(candidateRoot)) return { type: "root", path: path.dirname(candidateRoot) } as any;
  } catch (_) {}

  // Next, search upwards for BlazorAppCopilotTest/BlazorClubSample
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, "BlazorAppCopilotTest", "BlazorClubSample");
    const candidateFile = path.join(candidate, "appsettings.json");
    if (fs.existsSync(candidateFile)) return { type: "club", path: candidate } as any;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  // fallback: explicit alt path
  const alt = path.resolve(moduleDir, "..", "..", "..", "BlazorAppCopilotTest", "BlazorClubSample");
  if (fs.existsSync(path.join(alt, "appsettings.json"))) return { type: "club", path: alt } as any;

  return undefined;
}

export function loadBlazorAppSettings(rootDir?: string) {
  const startDir = rootDir || path.resolve(moduleDir);
  console.log("[loadBlazorAppSettings] invoked, starting search from", startDir);
  const found = findBlazorAppSettings(startDir);

  if (!found) {
    console.log("[loadBlazorAppSettings] could not find Blazor appsettings (searched upward). Looked from", startDir);
    return undefined;
  }

  let appSettings: string;
  let appSettingsDev: string | undefined;
  if ((found as any).type === "root") {
    appSettings = path.join((found as any).path, "appsettings.json");
    appSettingsDev = undefined;
    console.log("[loadBlazorAppSettings] using workspace root Blazor appsettings at", appSettings);
  } else {
    appSettings = path.join((found as any).path, "appsettings.json");
    appSettingsDev = path.join((found as any).path, "appsettings.Development.json");
    console.log("[loadBlazorAppSettings] using BlazorClubSample appsettings at", appSettings, "and dev override", appSettingsDev);
  }

  const base = tryReadJson(appSettings) || {};
  const dev = appSettingsDev ? (tryReadJson(appSettingsDev) || {}) : {};
  const config = { ...base, ...dev };
  // If BlazorClubSample appsettings exist, prefer them (they usually contain a username/password
  // connection string suitable for the node mssql client). This avoids attempting to use
  // "Active Directory Password" authentication strings that the node client can't use directly.
  try {
    // try a few candidate locations for BlazorClubSample
    const candidates = [
      path.resolve(moduleDir, "..", "..", "BlazorAppCopilotTest", "BlazorClubSample", "appsettings.json"),
      path.resolve(moduleDir, "..", "..", "..", "BlazorAppCopilotTest", "BlazorClubSample", "appsettings.json"),
      path.resolve("/workspaces/EnvoyApps/BlazorAppCopilotTest/BlazorClubSample/appsettings.json"),
    ];

    for (const clubPath of candidates) {
      try {
        if (!clubPath) continue;
        if (fs.existsSync(clubPath)) {
          const clubConfig = tryReadJson(clubPath) || {};
          if (clubConfig.ConnectionStrings && clubConfig.ConnectionStrings.DefaultConnection) {
            console.log('[loadBlazorAppSettings] BlazorClubSample appsettings found at', clubPath, '; preferring its DefaultConnection');
            Object.assign(config, clubConfig);
            break;
          }
        }
      } catch (err) {
        // ignore and try next
      }
    }
  } catch (err) {
    // ignore
  }

  if (config && config.ConnectionStrings && config.ConnectionStrings.DefaultConnection) {
    if (!process.env.SQLSERVER_CONNECTION_STRING) {
      process.env.SQLSERVER_CONNECTION_STRING = config.ConnectionStrings.DefaultConnection;
      // log masked info to help debugging (do not leak full password)
      // Use console so messages appear in container logs
  console.log("[loadBlazorAppSettings] Found Blazor ConnectionStrings.DefaultConnection; SQLSERVER_CONNECTION_STRING set to:", maskConnectionString(String(process.env.SQLSERVER_CONNECTION_STRING)));
    } else {
      console.log("[loadBlazorAppSettings] SQLSERVER_CONNECTION_STRING already set in environment; leaving it unchanged.");
    }
  } else {
    console.log("[loadBlazorAppSettings] No ConnectionStrings.DefaultConnection found in Blazor appsettings.");
  }

  try {
    process.env.BLAZOR_APPSETTINGS = JSON.stringify(config);
  } catch (err) {
    // ignore
  }

  return config;
}

export default loadBlazorAppSettings;
