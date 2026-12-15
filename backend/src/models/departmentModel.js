const { query } = require('../config/db');

async function findAll() {
  return query(`
    SELECT
      d.id,
      d.department_name,
      d.description,
      d.created_at,
      COUNT(e.id) AS employee_count
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id, d.department_name, d.description, d.created_at
    ORDER BY d.department_name ASC
  `);
}

async function findById(id) {
  const rows = await query(
    `SELECT
       d.id,
       d.department_name,
       d.description,
       d.created_at,
       COUNT(e.id) AS employee_count
     FROM departments d
     LEFT JOIN employees e ON e.department_id = d.id
     WHERE d.id = ?
     GROUP BY d.id, d.department_name, d.description, d.created_at
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByName(departmentName) {
  const rows = await query(
    'SELECT id, department_name, description, created_at FROM departments WHERE LOWER(department_name) = LOWER(?) LIMIT 1',
    [departmentName]
  );
  return rows[0] || null;
}

async function create({ department_name, description }) {
  const result = await query(
    'INSERT INTO departments (department_name, description) VALUES (?, ?)',
    [department_name, description || null]
  );
  return result.insertId;
}

async function update(id, { department_name, description }) {
  const result = await query(
    'UPDATE departments SET department_name = ?, description = ? WHERE id = ?',
    [department_name, description || null, id]
  );
  return result.affectedRows;
}

async function countEmployees(id) {
  const rows = await query(
    'SELECT COUNT(*) AS cnt FROM employees WHERE department_id = ?',
    [id]
  );
  return Number(rows[0]?.cnt || 0);
}

async function remove(id) {
  const result = await query('DELETE FROM departments WHERE id = ?', [id]);
  return result.affectedRows;
}

module.exports = {
  findAll,
  findById,
  findByName,
  create,
  update,
  countEmployees,
  remove,
};

