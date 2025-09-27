import loadBlazorAppSettings from "../server/loadBlazorConfig";

async function main() {
  try {
    loadBlazorAppSettings();
    const cs = process.env.SQLSERVER_CONNECTION_STRING;
    console.log('Using SQLSERVER_CONNECTION_STRING (masked):', cs ? cs.replace(/(password\s*=\s*)([^;]+)/i, '$1****') : null);

    if (!cs) {
      console.error('No SQLSERVER_CONNECTION_STRING found in environment.');
      process.exit(2);
    }

    const m = await import('mssql');
    const sql = (m && (m.default ?? m)) as any;

    // parse connection string
    const rawCs = String(cs);
    function parseCs(csstr: string) {
      return csstr.split(';').map(p=>p.trim()).filter(Boolean).reduce((acc:any,p)=>{ const i=p.indexOf('='); if(i===-1) return acc; acc[p.slice(0,i).trim().toLowerCase()] = p.slice(i+1).trim(); return acc }, {});
    }
    const csMap = parseCs(rawCs);

    let pool:any;
    // If AD password style, build config object
    const auth = (csMap['authentication']||'').toLowerCase();
    if (auth.includes('active directory') && auth.includes('password')) {
      console.log('Detected Azure AD authentication in connection string; attempting to connect via azure-active-directory-password if supported');
      const server = csMap['server'] || csMap['data source'] || csMap['address'] || csMap['host'] || '';
      const database = csMap['initial catalog'] || csMap['database'] || '';
      const user = csMap['user id'] || csMap['userid'] || csMap['uid'] || csMap['user'] || '';
      const password = csMap['password'] || '';
      const encrypt = (csMap['encrypt'] || 'true').toLowerCase() === 'true';
      const config:any = {
        server,
        options: { encrypt, database },
        authentication: { type: 'azure-active-directory-password', options: { userName: user, password } }
      };
      if (sql.ConnectionPool) {
        pool = await new sql.ConnectionPool(config).connect();
      } else if (typeof sql.connect === 'function') {
        pool = await sql.connect(config);
      } else throw new Error('mssql module has unknown shape');
    } else {
      // pass raw connection string
      if (typeof sql.connect === 'function') {
        pool = await sql.connect(rawCs);
      } else if (sql.ConnectionPool) {
        pool = await new sql.ConnectionPool(rawCs).connect();
      } else throw new Error('mssql module has unknown shape');
    }

    console.log('Connected. Querying INFORMATION_SCHEMA.TABLES ...');
    const res = await pool.request().query("SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE='BASE TABLE' ORDER BY TABLE_SCHEMA, TABLE_NAME");
    console.log('Found tables (first 200):');
    for (const r of res.recordset.slice(0,200)) {
      console.log(`${r.TABLE_SCHEMA}.${r.TABLE_NAME}`);
    }

    await pool.close();
    process.exit(0);
  } catch (err:any) {
    console.error('Error during connect/query:', err.message || err);
    process.exit(1);
  }
}

main();
