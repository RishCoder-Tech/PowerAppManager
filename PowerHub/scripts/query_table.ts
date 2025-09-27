import loadBlazorAppSettings from '../server/loadBlazorConfig';

async function main() {
  try {
    loadBlazorAppSettings();
    const cs = process.env.SQLSERVER_CONNECTION_STRING as string;
    if (!cs) {
      console.error('No SQLSERVER_CONNECTION_STRING');
      process.exit(2);
    }
    const m = await import('mssql');
    const sql = (m && (m.default ?? m)) as any;
    let pool:any;
    if (typeof sql.connect === 'function') {
      pool = await sql.connect(cs);
    } else if (sql.ConnectionPool) {
      pool = await new sql.ConnectionPool(cs).connect();
    } else {
      throw new Error('mssql module has unknown shape');
    }

    const table = process.env.TABLE || 'AppManagement.App';
    console.log('Querying top 20 from', table);
    const res = await pool.request().query(`SELECT TOP (20) * FROM ${table}`);
    console.log('columns:', Object.keys(res.recordset[0] || {}));
    console.log('rows (first 10):');
    console.dir(res.recordset.slice(0,10), { depth: 2 });
    await pool.close();
    process.exit(0);
  } catch (err:any) {
    console.error('Error:', err.message || err);
    process.exit(1);
  }
}

main();
