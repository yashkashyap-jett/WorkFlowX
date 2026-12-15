const { query } = require('../config/db');

const DEFAULT_LEAVE_ALLOCATIONS = [
  { leave_type: 'annual', total_days: 15 },
  { leave_type: 'sick', total_days: 10 },
  { leave_type: 'casual', total_days: 7 },
];

async function initializeForEmployee(employeeId, connection = null) {
  const sql = `
    INSERT INTO leave_balances (employee_id, leave_type, total_days, used_days)
    VALUES (?, ?, ?, 0)
  `;
  for (const item of DEFAULT_LEAVE_ALLOCATIONS) {
    const params = [employeeId, item.leave_type, item.total_days];
    if (connection) {
      await connection.query(sql, params);
    } else {
      await query(sql, params);
    }
  }
}

async function findByEmployeeId(employeeId) {
  return query(
    `SELECT
       id,
       employee_id,
       leave_type,
       total_days,
       used_days,
       (total_days - used_days) AS remaining_days,
       created_at,
       updated_at
     FROM leave_balances
     WHERE employee_id = ?
     ORDER BY FIELD(leave_type, 'annual', 'sick', 'casual')`,
    [employeeId]
  );
}

async function findByEmployeeAndType(employeeId, leaveType, connection = null, lockForUpdate = false) {
  const lockClause = lockForUpdate ? 'FOR UPDATE' : '';
  const sql = `
    SELECT
      id,
      employee_id,
      leave_type,
      total_days,
      used_days,
      (total_days - used_days) AS remaining_days
    FROM leave_balances
    WHERE employee_id = ? AND leave_type = ?
    LIMIT 1
    ${lockClause}
  `;
  if (connection) {
    const [rows] = await connection.query(sql, [employeeId, leaveType]);
    return rows[0] || null;
  }
  const rows = await query(sql, [employeeId, leaveType]);
  return rows[0] || null;
}

async function incrementUsedDays(employeeId, leaveType, days, connection) {
  const [result] = await connection.query(
    `UPDATE leave_balances
     SET used_days = used_days + ?
     WHERE employee_id = ? AND leave_type = ? AND (total_days - used_days) >= ?`,
    [days, employeeId, leaveType, days]
  );
  return result.affectedRows;
}

module.exports = {
  DEFAULT_LEAVE_ALLOCATIONS,
  initializeForEmployee,
  findByEmployeeId,
  findByEmployeeAndType,
  incrementUsedDays,
};

