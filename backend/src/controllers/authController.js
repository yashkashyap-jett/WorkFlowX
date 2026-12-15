const authService = require('../services/authService');
const { sendSuccess } = require('../utils/response');

async function login(req, res, next) {
  try {
    const result = await authService.login({
      email: req.body.email,
      password: req.body.password,
    });
    return sendSuccess(res, {
      message: 'Login successful.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    return sendSuccess(res, {
      message: 'Logged out successfully.',
      data: { loggedOut: true },
    });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getCurrentProfile(req.user.id);
    return sendSuccess(res, {
      message: 'Authenticated user retrieved.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  login,
  logout,
  me,
};

