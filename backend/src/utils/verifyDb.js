const { testConnection, query, pool } = require('../config/db');

async function verifyDatabase() {
  try {
    const conn = await testConnection();
    console.log(`[DB] Connected to MySQL database: ${conn.database}`);

    const tables = await query('SHOW TABLES');
    console.log('[DB] Tables found:', tables.map((row) => Object.values(row)[0]));

    const counts = await query(`
      SELECT 'departments' AS table_name, COUNT(*) AS row_count FROM departments
      UNION ALL
      SELECT 'employees', COUNT(*) FROM employees
      UNION ALL
      SELECT 'leave_balances', COUNT(*) FROM leave_balances
      UNION ALL
      SELECT 'leave_requests', COUNT(*) FROM leave_requests
      UNION ALL
      SELECT 'leave_approvals', COUNT(*) FROM leave_approvals
    `);
    console.table(counts);
  } catch (error) {
    console.error('[DB] Verification failed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

verifyDatabase();

