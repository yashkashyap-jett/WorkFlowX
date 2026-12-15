const departmentService = require('../services/departmentService');
const { sendSuccess } = require('../utils/response');

async function getDepartments(req, res, next) {
  try {
    const departments = await departmentService.listDepartments();
    return sendSuccess(res, {
      message: 'Departments retrieved successfully.',
      data: { departments },
    });
  } catch (error) {
    return next(error);
  }
}

async function createDepartment(req, res, next) {
  try {
    const department = await departmentService.createDepartment({
      department_name: req.body.department_name,
      description: req.body.description,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Department created successfully.',
      data: { department },
    });
  } catch (error) {
    return next(error);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const department = await departmentService.updateDepartment(req.params.id, {
      department_name: req.body.department_name,
      description: req.body.description,
    });
    return sendSuccess(res, {
      message: 'Department updated successfully.',
      data: { department },
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteDepartment(req, res, next) {
  try {
    const result = await departmentService.deleteDepartment(req.params.id);
    return sendSuccess(res, {
      message: 'Department deleted successfully.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};

