const { query } = require('../config/db');

const LEAVE_SELECT = `
  SELECT
    lr.id,
    lr.employee_id,
    e.name AS employee_name,
    e.email AS employee_email,
    e.designation AS employee_designation,
    e.department_id,
    d.department_name,
    e.manager_id,
    m.name AS manager_name,
    lr.leave_type,
    lr.start_date,
    lr.end_date,
    lr.total_days,
    lr.reason,
    lr.status,
    lr.created_at,
    lr.updated_at,
    la.id AS approval_id,
    la.manager_id AS decided_by_id,
    approver.name AS decided_by_name,
    la.decision,
    la.remarks,
    la.decided_at,
    (lb.total_days - lb.used_days) AS remaining_balance
  FROM leave_requests lr
  INNER JOIN employees e ON e.id = lr.employee_id
  LEFT JOIN departments d ON d.id = e.department_id
  LEFT JOIN employees m ON m.id = e.manager_id
  LEFT JOIN leave_approvals la ON la.leave_request_id = lr.id
  LEFT JOIN employees approver ON approver.id = la.manager_id
  LEFT JOIN leave_balances lb ON lb.employee_id = lr.employee_id AND lb.leave_type = lr.leave_type
`;

async function findById(id, connection = null, lockForUpdate = false) {
  const lockClause = lockForUpdate ? 'FOR UPDATE' : '';
  if (lockForUpdate && connection) {
    // Lock only the base leave_requests row first to avoid InnoDB locking across outer joins
    const [lockedRows] = await connection.query(
      'SELECT * FROM leave_requests WHERE id = ? LIMIT 1 FOR UPDATE',
      [id]
    );
    if (!lockedRows[0]) return null;
    const [detailRows] = await connection.query(
      `${LEAVE_SELECT} WHERE lr.id = ? LIMIT 1`,
      [id]
    );
    return detailRows[0] || null;
  }

  const sql = `${LEAVE_SELECT} WHERE lr.id = ? LIMIT 1 ${lockClause}`;
  if (connection) {
    const [rows] = await connection.query(sql, [id]);
    return rows[0] || null;
  }
  const rows = await query(sql, [id]);
  return rows[0] || null;
}

async function findOverlappingActive(employeeId, startDate, endDate, connection = null) {
  const sql = `
    SELECT id, leave_type, start_date, end_date, status
    FROM leave_requests
    WHERE employee_id = ?
      AND status IN ('pending', 'approved')
      AND start_date <= ?
      AND end_date >= ?
    LIMIT 1
  `;
  const params = [employeeId, endDate, startDate];
  if (connection) {
    const [rows] = await connection.query(sql, params);
    return rows[0] || null;
  }
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function findAll({
  employeeId = null,
  managerId = null,
  departmentId = null,
  status = '',
  leaveType = '',
  startDate = '',
  endDate = '',
  search = '',
  page = 1,
  limit = 10,
} = {}) {
  const conditions = [];
  const params = [];

  if (employeeId) {
    conditions.push('lr.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (managerId) {
    conditions.push('e.manager_id = ?');
    params.push(Number(managerId));
  }
  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('lr.status = ?');
    params.push(status);
  }
  if (leaveType) {
    conditions.push('lr.leave_type = ?');
    params.push(leaveType);
  }
  if (startDate) {
    conditions.push('lr.end_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('lr.start_date <= ?');
    params.push(endDate);
  }
  if (search) {
    const like = `%${search}%`;
    conditions.push('(e.name LIKE ? OR e.email LIKE ? OR lr.reason LIKE ?)');
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 10));
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM leave_requests lr
     INNER JOIN employees e ON e.id = lr.employee_id
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const items = await query(
    `${LEAVE_SELECT}
     ${whereClause}
     ORDER BY FIELD(lr.status, 'pending', 'approved', 'rejected', 'cancelled'), lr.created_at DESC, lr.id DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    items,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

async function create({ employee_id, leave_type, start_date, end_date, total_days, reason }, connection = null) {
  const sql = `
    INSERT INTO leave_requests
      (employee_id, leave_type, start_date, end_date, total_days, reason, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `;
  const params = [employee_id, leave_type, start_date, end_date, total_days, reason];
  if (connection) {
    const [result] = await connection.query(sql, params);
    return result.insertId;
  }
  const result = await query(sql, params);
  return result.insertId;
}

async function updateStatus(id, status, connection = null) {
  const sql = 'UPDATE leave_requests SET status = ? WHERE id = ?';
  if (connection) {
    const [result] = await connection.query(sql, [status, id]);
    return result.affectedRows;
  }
  const result = await query(sql, [status, id]);
  return result.affectedRows;
}

module.exports = {
  findById,
  findOverlappingActive,
  findAll,
  create,
  updateStatus,
};

