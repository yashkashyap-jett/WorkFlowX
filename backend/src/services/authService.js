const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const employeeModel = require('../models/employeeModel');

async function login({ email, password }) {
  const employee = await employeeModel.findAuthByEmail(email);
  if (!employee) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, employee.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!env.jwt.secret) {
    throw new AppError('JWT secret is not configured on the server.', 500);
  }

  const token = jwt.sign(
    {
      id: employee.id,
      role: employee.role,
      email: employee.email,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  const safeUser = await employeeModel.findById(employee.id);
  return { token, user: safeUser };
}

async function getCurrentProfile(userId) {
  const user = await employeeModel.findById(userId);
  if (!user) {
    throw new AppError('Employee not found.', 404);
  }
  return user;
}

module.exports = {
  login,
  getCurrentProfile,
};

