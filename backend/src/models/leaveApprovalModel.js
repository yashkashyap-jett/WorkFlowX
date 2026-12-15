const { query } = require('../config/db');

async function findByLeaveRequestId(leaveRequestId, connection = null) {
  const sql = `
    SELECT
      la.id,
      la.leave_request_id,
      la.manager_id,
      m.name AS manager_name,
      la.decision,
      la.remarks,
      la.decided_at
    FROM leave_approvals la
    LEFT JOIN employees m ON m.id = la.manager_id
    WHERE la.leave_request_id = ?
    LIMIT 1
  `;
  if (connection) {
    const [rows] = await connection.query(sql, [leaveRequestId]);
    return rows[0] || null;
  }
  const rows = await query(sql, [leaveRequestId]);
  return rows[0] || null;
}

async function create({ leave_request_id, manager_id, decision, remarks }, connection) {
  const [result] = await connection.query(
    `INSERT INTO leave_approvals (leave_request_id, manager_id, decision, remarks)
     VALUES (?, ?, ?, ?)`,
    [leave_request_id, manager_id, decision, remarks || null]
  );
  return result.insertId;
}

module.exports = {
  findByLeaveRequestId,
  create,
};

