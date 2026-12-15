const employeeService = require('../services/employeeService');
const { sendSuccess } = require('../utils/response');

async function getEmployees(req, res, next) {
  try {
    const result = await employeeService.listEmployees(req.user, {
      search: req.query.search,
      departmentId: req.query.departmentId,
      role: req.query.role,
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, {
      message: 'Employees retrieved successfully.',
      data: { employees: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (error) {
    return next(error);
  }
}

async function getEmployeeById(req, res, next) {
  try {
    const employee = await employeeService.getEmployeeById(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Employee retrieved successfully.',
      data: { employee },
    });
  } catch (error) {
    return next(error);
  }
}

async function createEmployee(req, res, next) {
  try {
    const employee = await employeeService.createEmployee(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Employee created successfully.',
      data: { employee },
    });
  } catch (error) {
    return next(error);
  }
}

async function updateEmployee(req, res, next) {
  try {
    const employee = await employeeService.updateEmployee(req.user, req.params.id, req.body);
    return sendSuccess(res, {
      message: 'Employee updated successfully.',
      data: { employee },
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteEmployee(req, res, next) {
  try {
    const result = await employeeService.deleteEmployee(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Employee deleted successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};

