const { query } = require('../config/db');

async function getAdminDashboardStats() {
  const [empCount] = await query('SELECT COUNT(*) AS total_employees FROM employees');
  const [deptCount] = await query('SELECT COUNT(*) AS total_departments FROM departments');
  const leaveCounts = await query(`
    SELECT status, COUNT(*) AS cnt
    FROM leave_requests
    GROUP BY status
  `);

  const statusMap = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  for (const row of leaveCounts) {
    statusMap[row.status] = Number(row.cnt);
  }

  const departmentDistribution = await query(`
    SELECT
      d.id,
      d.department_name,
      COUNT(e.id) AS employee_count
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id, d.department_name
    ORDER BY employee_count DESC, d.department_name ASC
  `);

  const recentLeaveRequests = await query(`
    SELECT
      lr.id,
      lr.employee_id,
      e.name AS employee_name,
      d.department_name,
      lr.leave_type,
      lr.start_date,
      lr.end_date,
      lr.total_days,
      lr.status,
      lr.created_at
    FROM leave_requests lr
    INNER JOIN employees e ON e.id = lr.employee_id
    LEFT JOIN departments d ON d.id = e.department_id
    ORDER BY lr.created_at DESC, lr.id DESC
    LIMIT 6
  `);

  return {
    summary: {
      totalEmployees: Number(empCount?.total_employees || 0),
      totalDepartments: Number(deptCount?.total_departments || 0),
      pendingRequests: statusMap.pending,
      approvedRequests: statusMap.approved,
      rejectedRequests: statusMap.rejected,
      cancelledRequests: statusMap.cancelled,
    },
    departmentDistribution,
    recentLeaveRequests,
  };
}

async function getManagerDashboardStats(managerId) {
  const [teamCount] = await query(
    'SELECT COUNT(*) AS total_team_members FROM employees WHERE manager_id = ?',
    [managerId]
  );

  const leaveCounts = await query(
    `SELECT lr.status, COUNT(*) AS cnt
     FROM leave_requests lr
     INNER JOIN employees e ON e.id = lr.employee_id
     WHERE e.manager_id = ?
     GROUP BY lr.status`,
    [managerId]
  );

  const statusMap = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  for (const row of leaveCounts) {
    statusMap[row.status] = Number(row.cnt);
  }

  const pendingApprovals = await query(
    `SELECT
       lr.id,
       lr.employee_id,
       e.name AS employee_name,
       e.designation,
       d.department_name,
       lr.leave_type,
       lr.start_date,
       lr.end_date,
       lr.total_days,
       lr.reason,
       lr.status,
       lr.created_at,
       (lb.total_days - lb.used_days) AS remaining_balance
     FROM leave_requests lr
     INNER JOIN employees e ON e.id = lr.employee_id
     LEFT JOIN departments d ON d.id = e.department_id
     LEFT JOIN leave_balances lb ON lb.employee_id = lr.employee_id AND lb.leave_type = lr.leave_type
     WHERE e.manager_id = ? AND lr.status = 'pending'
     ORDER BY lr.created_at ASC`,
    [managerId]
  );

  const teamLeaveActivity = await query(
    `SELECT
       lr.id,
       lr.employee_id,
       e.name AS employee_name,
       lr.leave_type,
       lr.start_date,
       lr.end_date,
       lr.total_days,
       lr.status,
       la.remarks,
       la.decided_at,
       lr.created_at
     FROM leave_requests lr
     INNER JOIN employees e ON e.id = lr.employee_id
     LEFT JOIN leave_approvals la ON la.leave_request_id = lr.id
     WHERE e.manager_id = ?
     ORDER BY lr.updated_at DESC, lr.id DESC
     LIMIT 8`,
    [managerId]
  );

  return {
    summary: {
      totalTeamMembers: Number(teamCount?.total_team_members || 0),
      pendingApprovals: statusMap.pending,
      approvedRequests: statusMap.approved,
      rejectedRequests: statusMap.rejected,
    },
    pendingApprovals,
    teamLeaveActivity,
  };
}

async function getEmployeeDashboardStats(employeeId) {
  const balances = await query(
    `SELECT
       id,
       leave_type,
       total_days,
       used_days,
       (total_days - used_days) AS remaining_days
     FROM leave_balances
     WHERE employee_id = ?
     ORDER BY FIELD(leave_type, 'annual', 'sick', 'casual')`,
    [employeeId]
  );

  const leaveCounts = await query(
    `SELECT status, COUNT(*) AS cnt
     FROM leave_requests
     WHERE employee_id = ?
     GROUP BY status`,
    [employeeId]
  );

  const statusMap = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  for (const row of leaveCounts) {
    statusMap[row.status] = Number(row.cnt);
  }

  const recentHistory = await query(
    `SELECT
       lr.id,
       lr.leave_type,
       lr.start_date,
       lr.end_date,
       lr.total_days,
       lr.reason,
       lr.status,
       lr.created_at,
       la.remarks,
       approver.name AS decided_by_name,
       la.decided_at
     FROM leave_requests lr
     LEFT JOIN leave_approvals la ON la.leave_request_id = lr.id
     LEFT JOIN employees approver ON approver.id = la.manager_id
     WHERE lr.employee_id = ?
     ORDER BY lr.created_at DESC, lr.id DESC
     LIMIT 6`,
    [employeeId]
  );

  const totalAllocated = balances.reduce((sum, b) => sum + Number(b.total_days), 0);
  const totalUsed = balances.reduce((sum, b) => sum + Number(b.used_days), 0);
  const totalAvailable = balances.reduce((sum, b) => sum + Number(b.remaining_days), 0);

  return {
    summary: {
      totalAllocated,
      totalUsed,
      totalAvailable,
      pendingRequests: statusMap.pending,
      approvedRequests: statusMap.approved,
      rejectedRequests: statusMap.rejected,
      cancelledRequests: statusMap.cancelled,
    },
    balances,
    recentHistory,
  };
}

async function getDepartmentSummaryReport(managerId = null) {
  const params = [];
  const managerCondition = managerId ? 'WHERE e.manager_id = ?' : '';
  if (managerId) params.push(managerId);

  return query(
    `SELECT
       d.id AS department_id,
       d.department_name,
       d.description,
       COUNT(DISTINCT e.id) AS total_employees,
       COUNT(DISTINCT CASE WHEN e.role = 'manager' THEN e.id END) AS managers_count,
       COUNT(DISTINCT CASE WHEN lr.status = 'pending' THEN lr.id END) AS pending_requests,
       COUNT(DISTINCT CASE WHEN lr.status = 'approved' THEN lr.id END) AS approved_requests,
       COUNT(DISTINCT CASE WHEN lr.status = 'rejected' THEN lr.id END) AS rejected_requests,
       COALESCE(SUM(CASE WHEN lr.status = 'approved' THEN lr.total_days ELSE 0 END), 0) AS total_approved_days
     FROM departments d
     LEFT JOIN employees e ON e.department_id = d.id
     LEFT JOIN leave_requests lr ON lr.employee_id = e.id
     ${managerCondition}
     GROUP BY d.id, d.department_name, d.description
     ORDER BY total_employees DESC, d.department_name ASC`,
    params
  );
}

async function getLeaveSummaryReport({ managerId = null, startDate = '', endDate = '' } = {}) {
  const conditions = [];
  const params = [];

  if (managerId) {
    conditions.push('e.manager_id = ?');
    params.push(managerId);
  }
  if (startDate) {
    conditions.push('lr.start_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('lr.end_date <= ?');
    params.push(endDate);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const byTypeAndStatus = await query(
    `SELECT
       lr.leave_type,
       lr.status,
       COUNT(*) AS request_count,
       COALESCE(SUM(lr.total_days), 0) AS total_days
     FROM leave_requests lr
     INNER JOIN employees e ON e.id = lr.employee_id
     ${whereClause}
     GROUP BY lr.leave_type, lr.status
     ORDER BY FIELD(lr.leave_type, 'annual', 'sick', 'casual'), lr.status`,
    params
  );

  const approvalHistory = await query(
    `SELECT
       la.id AS approval_id,
       lr.id AS leave_request_id,
       emp.name AS employee_name,
       d.department_name,
       lr.leave_type,
       lr.start_date,
       lr.end_date,
       lr.total_days,
       la.decision,
       mgr.name AS decided_by_name,
       la.remarks,
       la.decided_at
     FROM leave_approvals la
     INNER JOIN leave_requests lr ON lr.id = la.leave_request_id
     INNER JOIN employees emp ON emp.id = lr.employee_id
     LEFT JOIN departments d ON d.id = emp.department_id
     INNER JOIN employees mgr ON mgr.id = la.manager_id
     ${managerId ? 'WHERE emp.manager_id = ?' : ''}
     ORDER BY la.decided_at DESC, la.id DESC
     LIMIT 25`,
    managerId ? [managerId] : []
  );

  return {
    byTypeAndStatus,
    approvalHistory,
  };
}

module.exports = {
  getAdminDashboardStats,
  getManagerDashboardStats,
  getEmployeeDashboardStats,
  getDepartmentSummaryReport,
  getLeaveSummaryReport,
};

