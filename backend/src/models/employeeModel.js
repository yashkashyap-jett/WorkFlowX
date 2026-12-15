const { query } = require('../config/db');

const SAFE_EMPLOYEE_SELECT = `
  SELECT
    e.id,
    e.name,
    e.email,
    e.role,
    e.department_id,
    d.department_name,
    e.manager_id,
    m.name AS manager_name,
    e.phone,
    e.designation,
    e.joining_date,
    e.created_at,
    e.updated_at
  FROM employees e
  LEFT JOIN departments d ON e.department_id = d.id
  LEFT JOIN employees m ON e.manager_id = m.id
`;

async function findAuthByEmail(email) {
  const rows = await query(
    `SELECT id, name, email, password_hash, role, department_id, manager_id
     FROM employees
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findByEmail(email) {
  const rows = await query(
    `${SAFE_EMPLOYEE_SELECT}
     WHERE e.email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findById(id) {
  const rows = await query(
    `${SAFE_EMPLOYEE_SELECT}
     WHERE e.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findAll({ search = '', departmentId = null, role = '', managerId = null, page = 1, limit = 10 } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    const likeTerm = `%${search}%`;
    conditions.push('(e.name LIKE ? OR e.email LIKE ? OR e.designation LIKE ?)');
    params.push(likeTerm, likeTerm, likeTerm);
  }

  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(Number(departmentId));
  }

  if (role) {
    conditions.push('e.role = ?');
    params.push(role);
  }

  if (managerId) {
    conditions.push('e.manager_id = ?');
    params.push(Number(managerId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 10));
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM employees e
     ${whereClause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const items = await query(
    `${SAFE_EMPLOYEE_SELECT}
     ${whereClause}
     ORDER BY e.created_at DESC, e.id DESC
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

async function create(employeeData, connection = null) {
  const runner = connection ? connection.query.bind(connection) : null;
  const sql = `
    INSERT INTO employees
      (name, email, password_hash, role, department_id, manager_id, phone, designation, joining_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    employeeData.name,
    employeeData.email,
    employeeData.password_hash,
    employeeData.role,
    employeeData.department_id ?? null,
    employeeData.manager_id ?? null,
    employeeData.phone ?? null,
    employeeData.designation,
    employeeData.joining_date,
  ];

  if (runner) {
    const [result] = await runner(sql, params);
    return result.insertId;
  }
  const result = await query(sql, params);
  return result.insertId;
}

async function update(id, fields) {
  const allowedColumns = [
    'name',
    'email',
    'password_hash',
    'role',
    'department_id',
    'manager_id',
    'phone',
    'designation',
    'joining_date',
  ];

  const setClauses = [];
  const params = [];

  for (const col of allowedColumns) {
    if (Object.prototype.hasOwnProperty.call(fields, col)) {
      setClauses.push(`${col} = ?`);
      params.push(fields[col]);
    }
  }

  if (setClauses.length === 0) {
    return 0;
  }

  params.push(id);
  const result = await query(
    `UPDATE employees SET ${setClauses.join(', ')} WHERE id = ?`,
    params
  );
  return result.affectedRows;
}

async function hasAuditHistory(id) {
  const reqRows = await query(
    'SELECT COUNT(*) AS cnt FROM leave_requests WHERE employee_id = ?',
    [id]
  );
  const appRows = await query(
    'SELECT COUNT(*) AS cnt FROM leave_approvals WHERE manager_id = ?',
    [id]
  );
  return Number(reqRows[0]?.cnt || 0) > 0 || Number(appRows[0]?.cnt || 0) > 0;
}

async function remove(id) {
  const result = await query('DELETE FROM employees WHERE id = ?', [id]);
  return result.affectedRows;
}

module.exports = {
  findAuthByEmail,
  findByEmail,
  findById,
  findAll,
  create,
  update,
  hasAuditHistory,
  remove,
};

