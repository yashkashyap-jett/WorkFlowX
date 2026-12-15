import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'workflowx-test-jwt-secret-key-32chars';

const employeeModel = require('../src/models/employeeModel');
const app = require('../src/app');

describe('Phase 2: Authentication & JWT Middleware', () => {
  let passwordHash;

  beforeEach(async () => {
    vi.restoreAllMocks();
    passwordHash = await bcrypt.hash('Admin@123', 10);
  });

  it('POST /api/auth/login succeeds with valid credentials and hides password_hash', async () => {
    vi.spyOn(employeeModel, 'findAuthByEmail').mockResolvedValue({
      id: 1,
      name: 'Siddharth Rao',
      email: 'admin@workflowx.com',
      password_hash: passwordHash,
      role: 'admin',
      department_id: 3,
      manager_id: null,
    });

    vi.spyOn(employeeModel, 'findById').mockResolvedValue({
      id: 1,
      name: 'Siddharth Rao',
      email: 'admin@workflowx.com',
      role: 'admin',
      department_id: 3,
      department_name: 'Human Resources',
      manager_id: null,
      manager_name: null,
      phone: '+91-9876500001',
      designation: 'System Administrator',
      joining_date: '2024-01-15',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@workflowx.com', password: 'Admin@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('admin@workflowx.com');
    expect(res.body.data.user).not.toHaveProperty('password_hash');

    // Verify GET /api/auth/me works with the issued JWT
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.data.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('admin');
    expect(meRes.body.data.user).not.toHaveProperty('password_hash');
  });

  it('POST /api/auth/login rejects invalid password with 401', async () => {
    vi.spyOn(employeeModel, 'findAuthByEmail').mockResolvedValue({
      id: 1,
      name: 'Siddharth Rao',
      email: 'admin@workflowx.com',
      password_hash: passwordHash,
      role: 'admin',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@workflowx.com', password: 'WrongPassword!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/auth/me rejects missing or malformed JWT with 401', async () => {
    const resNoToken = await request(app).get('/api/auth/me');
    expect(resNoToken.status).toBe(401);

    const resBadToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(resBadToken.status).toBe(401);
  });
});

