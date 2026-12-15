import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'workflowx-test-jwt-secret-key-32chars';

const db = require('../src/config/db');
const app = require('../src/app');

/**
 * In-memory relational simulator for workflowx_db tables and InnoDB transactions.
 * Executes real SQL pattern matching on parameterized queries and supports
 * beginTransaction / commit / rollback for testing transactional integrity.
 */
function createInMemoryDatabase(initialState) {
  let state = structuredClone(initialState);

  function cloneState(s) {
    return structuredClone(s);
  }

  function runSql(targetState, rawSql, params = []) {
    const sql = rawSql.replace(/\s+/g, ' ').trim();

    // 1. Auth lookup
    if (sql.startsWith('SELECT id, name, email, password_hash, role, department_id, manager_id FROM employees WHERE email = ?')) {
      const row = targetState.employees.find((e) => e.email.toLowerCase() === String(params[0]).toLowerCase());
      return [[row ? { ...row } : undefined].filter(Boolean)];
    }

    // 2. Employee findById / findByEmail (SAFE_EMPLOYEE_SELECT)
    if (sql.includes('FROM employees e') && sql.includes('WHERE e.id = ?')) {
      const e = targetState.employees.find((emp) => emp.id === Number(params[0]));
      if (!e) return [[]];
      const dept = targetState.departments.find((d) => d.id === e.department_id);
      const mgr = targetState.employees.find((m) => m.id === e.manager_id);
      const { password_hash, ...safe } = e;
      return [[{ ...safe, department_name: dept?.department_name || null, manager_name: mgr?.name || null }]];
    }

    if (sql.includes('FROM employees e') && sql.includes('WHERE e.email = ?')) {
      const e = targetState.employees.find((emp) => emp.email.toLowerCase() === String(params[0]).toLowerCase());
      if (!e) return [[]];
      const dept = targetState.departments.find((d) => d.id === e.department_id);
      const mgr = targetState.employees.find((m) => m.id === e.manager_id);
      const { password_hash, ...safe } = e;
      return [[{ ...safe, department_name: dept?.department_name || null, manager_name: mgr?.name || null }]];
    }

    // 3. Department lookups
    if (sql.includes('FROM departments d') && sql.includes('WHERE d.id = ?')) {
      const d = targetState.departments.find((dept) => dept.id === Number(params[0]));
      if (!d) return [[]];
      const employee_count = targetState.employees.filter((e) => e.department_id === d.id).length;
      return [[{ ...d, employee_count }]];
    }

    if (sql.startsWith('INSERT INTO employees')) {
      const [name, email, password_hash, role, department_id, manager_id, phone, designation, joining_date] = params;
      if (targetState.employees.some((e) => e.email.toLowerCase() === email.toLowerCase())) {
        const err = new Error('Duplicate entry');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const nextId = targetState.employees.reduce((max, e) => Math.max(max, e.id), 0) + 1;
      targetState.employees.push({
        id: nextId,
        name,
        email,
        password_hash,
        role,
        department_id,
        manager_id,
        phone,
        designation,
        joining_date,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return [{ insertId: nextId, affectedRows: 1 }];
    }

    if (sql.startsWith('INSERT INTO leave_balances')) {
      const [employee_id, leave_type, total_days] = params;
      const nextId = targetState.leave_balances.reduce((max, b) => Math.max(max, b.id), 0) + 1;
      targetState.leave_balances.push({
        id: nextId,
        employee_id: Number(employee_id),
        leave_type,
        total_days: Number(total_days),
        used_days: 0,
      });
      return [{ insertId: nextId, affectedRows: 1 }];
    }

    // 4. Leave balance queries
    if (sql.includes('FROM leave_balances') && sql.includes('WHERE employee_id = ? AND leave_type = ?')) {
      const [employee_id, leave_type] = params;
      const b = targetState.leave_balances.find(
        (row) => row.employee_id === Number(employee_id) && row.leave_type === leave_type
      );
      if (!b) return [[]];
      return [[{ ...b, remaining_days: b.total_days - b.used_days }]];
    }

    if (sql.includes('FROM leave_balances') && sql.includes('WHERE employee_id = ?')) {
      const rows = targetState.leave_balances
        .filter((row) => row.employee_id === Number(params[0]))
        .map((b) => ({ ...b, remaining_days: b.total_days - b.used_days }));
      return [rows];
    }

    if (sql.startsWith('UPDATE leave_balances SET used_days = used_days + ?')) {
      const [days, employee_id, leave_type, minAvailable] = params;
      const b = targetState.leave_balances.find(
        (row) =>
          row.employee_id === Number(employee_id) &&
          row.leave_type === leave_type &&
          row.total_days - row.used_days >= Number(minAvailable)
      );
      if (!b) return [{ affectedRows: 0 }];
      b.used_days += Number(days);
      return [{ affectedRows: 1 }];
    }

    // 5. Overlap check
    if (sql.includes('FROM leave_requests') && sql.includes("status IN ('pending', 'approved')")) {
      const [employee_id, endDate, startDate] = params;
      const overlap = targetState.leave_requests.find(
        (lr) =>
          lr.employee_id === Number(employee_id) &&
          ['pending', 'approved'].includes(lr.status) &&
          lr.start_date <= endDate &&
          lr.end_date >= startDate
      );
      return [overlap ? [overlap] : []];
    }

    // 6. Lock leave_requests row
    if (sql === 'SELECT * FROM leave_requests WHERE id = ? LIMIT 1 FOR UPDATE') {
      const lr = targetState.leave_requests.find((r) => r.id === Number(params[0]));
      return [lr ? [{ ...lr }] : []];
    }

    // 7. Full leave request detail
    if (sql.includes('FROM leave_requests lr') && sql.includes('WHERE lr.id = ? LIMIT 1')) {
      const lr = targetState.leave_requests.find((r) => r.id === Number(params[0]));
      if (!lr) return [[]];
      const emp = targetState.employees.find((e) => e.id === lr.employee_id);
      const dept = targetState.departments.find((d) => d.id === emp?.department_id);
      const mgr = targetState.employees.find((m) => m.id === emp?.manager_id);
      const appRow = targetState.leave_approvals.find((a) => a.leave_request_id === lr.id);
      const approver = appRow ? targetState.employees.find((m) => m.id === appRow.manager_id) : null;
      const bal = targetState.leave_balances.find(
        (b) => b.employee_id === lr.employee_id && b.leave_type === lr.leave_type
      );
      return [[{
        ...lr,
        employee_name: emp?.name,
        employee_email: emp?.email,
        employee_designation: emp?.designation,
        department_id: emp?.department_id || null,
        department_name: dept?.department_name || null,
        manager_id: emp?.manager_id || null,
        manager_name: mgr?.name || null,
        approval_id: appRow?.id || null,
        decided_by_id: appRow?.manager_id || null,
        decided_by_name: approver?.name || null,
        decision: appRow?.decision || null,
        remarks: appRow?.remarks || null,
        decided_at: appRow?.decided_at || null,
        remaining_balance: bal ? bal.total_days - bal.used_days : null,
      }]];
    }

    // 8. Insert leave request
    if (sql.startsWith('INSERT INTO leave_requests')) {
      const [employee_id, leave_type, start_date, end_date, total_days, reason] = params;
      const nextId = targetState.leave_requests.reduce((max, r) => Math.max(max, r.id), 0) + 1;
      targetState.leave_requests.push({
        id: nextId,
        employee_id: Number(employee_id),
        leave_type,
        start_date,
        end_date,
        total_days: Number(total_days),
        reason,
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return [{ insertId: nextId, affectedRows: 1 }];
    }

    // 9. Update leave request status
    if (sql.startsWith('UPDATE leave_requests SET status = ? WHERE id = ?')) {
      const [status, id] = params;
      const lr = targetState.leave_requests.find((r) => r.id === Number(id));
      if (!lr) return [{ affectedRows: 0 }];
      lr.status = status;
      lr.updated_at = new Date().toISOString();
      return [{ affectedRows: 1 }];
    }

    // 10. Leave approval lookup & insert
    if (sql.includes('FROM leave_approvals la') && sql.includes('WHERE la.leave_request_id = ?')) {
      const a = targetState.leave_approvals.find((row) => row.leave_request_id === Number(params[0]));
      return [a ? [{ ...a }] : []];
    }

    if (sql.startsWith('INSERT INTO leave_approvals')) {
      const [leave_request_id, manager_id, decision, remarks] = params;
      if (targetState.simulateApprovalInsertError) {
        throw new Error('Simulated database failure during leave_approvals insert');
      }
      if (targetState.leave_approvals.some((a) => a.leave_request_id === Number(leave_request_id))) {
        const err = new Error('Duplicate approval');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const nextId = targetState.leave_approvals.reduce((max, a) => Math.max(max, a.id), 0) + 1;
      targetState.leave_approvals.push({
        id: nextId,
        leave_request_id: Number(leave_request_id),
        manager_id: Number(manager_id),
        decision,
        remarks,
        decided_at: new Date().toISOString(),
      });
      return [{ insertId: nextId, affectedRows: 1 }];
    }

    throw new Error(`Unhandled test SQL: ${sql}`);
  }

  return {
    getState: () => state,
    installMocks() {
      vi.spyOn(db.pool, 'query').mockImplementation(async (sql, params) => runSql(state, sql, params));
      vi.spyOn(db.pool, 'getConnection').mockImplementation(async () => {
        let txState = null;
        return {
          async beginTransaction() {
            txState = cloneState(state);
          },
          async query(sql, params) {
            return runSql(txState || state, sql, params);
          },
          async commit() {
            if (txState) {
              state = txState;
              txState = null;
            }
          },
          async rollback() {
            txState = null;
          },
          release() {},
        };
      });
    },
  };
}

function futureDate(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pastDate(daysAgo) {
  return futureDate(-daysAgo);
}

describe('WorkFlowX End-to-End Business Logic & Security Suite', () => {
  let memDb;
  let adminToken;
  let manager1Token;
  let manager2Token;
  let emp1Token;

  beforeEach(async () => {
    vi.restoreAllMocks();

    const adminHash = await bcrypt.hash('Admin@123', 10);
    const mgrHash = await bcrypt.hash('Manager@123', 10);
    const empHash = await bcrypt.hash('Employee@123', 10);

    memDb = createInMemoryDatabase({
      departments: [
        { id: 1, department_name: 'Engineering', description: 'Tech' },
        { id: 2, department_name: 'Operations', description: 'Ops' },
      ],
      employees: [
        {
          id: 1,
          name: 'Siddharth Rao',
          email: 'admin@workflowx.com',
          password_hash: adminHash,
          role: 'admin',
          department_id: 1,
          manager_id: null,
          phone: '9990000001',
          designation: 'Admin',
          joining_date: '2024-01-15',
        },
        {
          id: 2,
          name: 'Priya Sharma',
          email: 'priya@workflowx.com',
          password_hash: mgrHash,
          role: 'manager',
          department_id: 1,
          manager_id: 1,
          phone: '9990000002',
          designation: 'Engineering Manager',
          joining_date: '2024-03-01',
        },
        {
          id: 3,
          name: 'Rahul Verma',
          email: 'rahul@workflowx.com',
          password_hash: mgrHash,
          role: 'manager',
          department_id: 2,
          manager_id: 1,
          phone: '9990000003',
          designation: 'Operations Manager',
          joining_date: '2024-04-01',
        },
        {
          id: 4,
          name: 'Ananya Iyer',
          email: 'ananya@workflowx.com',
          password_hash: empHash,
          role: 'employee',
          department_id: 1,
          manager_id: 2,
          phone: '9990000004',
          designation: 'Software Engineer',
          joining_date: '2024-06-15',
        },
      ],
      leave_balances: [
        { id: 1, employee_id: 4, leave_type: 'annual', total_days: 10, used_days: 2 },
        { id: 2, employee_id: 4, leave_type: 'sick', total_days: 5, used_days: 0 },
        { id: 3, employee_id: 4, leave_type: 'casual', total_days: 5, used_days: 0 },
      ],
      leave_requests: [],
      leave_approvals: [],
      simulateApprovalInsertError: false,
    });

    memDb.installMocks();

    const loginAs = async (email, password) => {
      const res = await request(app).post('/api/auth/login').send({ email, password });
      return res.body.data.token;
    };

    adminToken = await loginAs('admin@workflowx.com', 'Admin@123');
    manager1Token = await loginAs('priya@workflowx.com', 'Manager@123');
    manager2Token = await loginAs('rahul@workflowx.com', 'Manager@123');
    emp1Token = await loginAs('ananya@workflowx.com', 'Employee@123');
  });

  it('1. Successful login returns JWT and user without password_hash', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ananya@workflowx.com', password: 'Employee@123' });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('employee');
    expect(res.body.data.user).not.toHaveProperty('password_hash');
  });

  it('2. Invalid login is rejected with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ananya@workflowx.com', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('3. Employee creation succeeds for admin and initializes leave balances', async () => {
    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Arjun Mehta',
        email: 'arjun@workflowx.com',
        password: 'Password@123',
        role: 'employee',
        department_id: 1,
        manager_id: 2,
        phone: '+91-9876543210',
        designation: 'Backend Developer',
        joining_date: '2025-01-15',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.employee.email).toBe('arjun@workflowx.com');
    expect(res.body.data.employee).not.toHaveProperty('password_hash');

    const balances = memDb.getState().leave_balances.filter(
      (b) => b.employee_id === res.body.data.employee.id
    );
    expect(balances).toHaveLength(3);
  });

  it('4. Duplicate email rejection returns 409 Conflict', async () => {
    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate User',
        email: 'ananya@workflowx.com',
        password: 'Password@123',
        role: 'employee',
        department_id: 1,
        manager_id: 2,
        designation: 'Engineer',
        joining_date: '2025-01-15',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('5 & 14. Unauthorized employee access and role restrictions return 401/403', async () => {
    // Unauthenticated access
    const unauth = await request(app).get('/api/employees');
    expect(unauth.status).toBe(401);

    // Employee trying to create an employee or elevate themselves to admin
    const empCreate = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        name: 'Hacker',
        email: 'hacker@workflowx.com',
        password: 'Password@123',
        role: 'admin',
        designation: 'Admin',
        joining_date: '2025-01-15',
      });
    expect(empCreate.status).toBe(403);

    const empUpdateSelfAdmin = await request(app)
      .put('/api/employees/4')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ role: 'admin' });
    expect(empUpdateSelfAdmin.status).toBe(403);

    // Employee trying to access admin dashboard
    const adminDash = await request(app)
      .get('/api/dashboard/admin')
      .set('Authorization', `Bearer ${emp1Token}`);
    expect(adminDash.status).toBe(403);

    // Employee trying to view another employee's profile
    const otherProfile = await request(app)
      .get('/api/employees/2')
      .set('Authorization', `Bearer ${emp1Token}`);
    expect(otherProfile.status).toBe(403);
  });

  it('6. Leave request submission calculates inclusive calendar days on backend and sets pending', async () => {
    const start = futureDate(5);
    const end = futureDate(7); // 3 inclusive calendar days

    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: start,
        end_date: end,
        total_days: 999, // Must be ignored by backend
        reason: 'Family vacation',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.leaveRequest.total_days).toBe(3);
    expect(res.body.data.leaveRequest.status).toBe('pending');
    expect(res.body.data.leaveRequest.manager_id).toBe(2);
  });

  it('7. Invalid leave dates (past start_date or end_date < start_date) are rejected with 400', async () => {
    const pastRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: pastDate(2),
        end_date: futureDate(2),
        reason: 'Invalid past date',
      });
    expect(pastRes.status).toBe(400);

    const reversedRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: futureDate(10),
        end_date: futureDate(8),
        reason: 'End before start',
      });
    expect(reversedRes.status).toBe(400);
  });

  it('8. Insufficient leave balance is rejected with 400', async () => {
    // Ananya has 8 remaining annual days (10 total - 2 used)
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: futureDate(10),
        end_date: futureDate(20), // 11 days > 8 available
        reason: 'Too many days',
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Insufficient/i);
  });

  it('9, 11 & 12. Manager approval deducts balance, creates approval record, and blocks duplicate approval', async () => {
    const submitRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: futureDate(5),
        end_date: futureDate(7), // 3 days
        reason: 'Short trip',
      });
    const leaveId = submitRes.body.data.leaveRequest.id;

    // Unassigned manager (Rahul) must be blocked with 403
    const wrongMgrRes = await request(app)
      .patch(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${manager2Token}`)
      .send({ remarks: 'Not my report' });
    expect(wrongMgrRes.status).toBe(403);

    // Assigned manager (Priya) approves
    const approveRes = await request(app)
      .patch(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${manager1Token}`)
      .send({ remarks: 'Enjoy your time off!' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.leaveRequest.status).toBe('approved');
    expect(approveRes.body.data.leaveRequest.decision).toBe('approved');
    expect(approveRes.body.data.leaveRequest.remarks).toBe('Enjoy your time off!');

    // Verify leave balance was deducted: 2 + 3 = 5 used, 5 remaining
    const bal = memDb.getState().leave_balances.find(
      (b) => b.employee_id === 4 && b.leave_type === 'annual'
    );
    expect(bal.used_days).toBe(5);

    // Duplicate approval must be prevented with 409 Conflict and balance must remain 5
    const dupRes = await request(app)
      .patch(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${manager1Token}`)
      .send({ remarks: 'Duplicate click' });

    expect(dupRes.status).toBe(409);
    expect(bal.used_days).toBe(5);
  });

  it('10. Manager rejection updates status and remarks without deducting leave balance', async () => {
    const submitRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'casual',
        start_date: futureDate(12),
        end_date: futureDate(13), // 2 days
        reason: 'Personal work',
      });
    const leaveId = submitRes.body.data.leaveRequest.id;

    const rejectRes = await request(app)
      .patch(`/api/leaves/${leaveId}/reject`)
      .set('Authorization', `Bearer ${manager1Token}`)
      .send({ remarks: 'Critical release week, please reschedule.' });

    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.leaveRequest.status).toBe('rejected');
    expect(rejectRes.body.data.leaveRequest.decision).toBe('rejected');
    expect(rejectRes.body.data.leaveRequest.remarks).toBe('Critical release week, please reschedule.');

    const bal = memDb.getState().leave_balances.find(
      (b) => b.employee_id === 4 && b.leave_type === 'casual'
    );
    expect(bal.used_days).toBe(0);
  });

  it('13. Transaction rollback restores leave_balances and leave_requests if approval log insert fails', async () => {
    const submitRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({
        leave_type: 'annual',
        start_date: futureDate(15),
        end_date: futureDate(16), // 2 days
        reason: 'Rollback test',
      });
    const leaveId = submitRes.body.data.leaveRequest.id;

    // Simulate failure at the final step of the transaction (inserting leave_approvals)
    memDb.getState().simulateApprovalInsertError = true;

    const approveRes = await request(app)
      .patch(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${manager1Token}`)
      .send({ remarks: 'Should roll back' });

    expect(approveRes.status).toBe(500);

    // Verify full rollback: leave_request is still 'pending' and used_days is still 2
    const lr = memDb.getState().leave_requests.find((r) => r.id === leaveId);
    const bal = memDb.getState().leave_balances.find(
      (b) => b.employee_id === 4 && b.leave_type === 'annual'
    );
    expect(lr.status).toBe('pending');
    expect(bal.used_days).toBe(2);
    expect(memDb.getState().leave_approvals).toHaveLength(0);
  });

  it('Bonus: Overlapping active leaves are blocked and approved leaves cannot be cancelled', async () => {
    const start = futureDate(25);
    const end = futureDate(27);

    const first = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ leave_type: 'sick', start_date: start, end_date: end, reason: 'Checkup' });
    expect(first.status).toBe(201);
    const leaveId = first.body.data.leaveRequest.id;

    // Overlapping submission
    const overlap = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${emp1Token}`)
      .send({ leave_type: 'casual', start_date: futureDate(26), end_date: futureDate(28), reason: 'Overlap' });
    expect(overlap.status).toBe(409);

    // Approve first request
    const approved = await request(app)
      .patch(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${manager1Token}`)
      .send({ remarks: 'Approved' });
    expect(approved.status).toBe(200);

    // Employee tries to cancel approved request -> blocked with 409, balance untouched
    const cancelApproved = await request(app)
      .patch(`/api/leaves/${leaveId}/cancel`)
      .set('Authorization', `Bearer ${emp1Token}`);
    expect(cancelApproved.status).toBe(409);
  });
});

