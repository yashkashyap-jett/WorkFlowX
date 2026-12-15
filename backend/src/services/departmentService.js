const AppError = require('../utils/AppError');
const departmentModel = require('../models/departmentModel');

async function listDepartments() {
  return departmentModel.findAll();
}

async function createDepartment({ department_name, description }) {
  const existing = await departmentModel.findByName(department_name);
  if (existing) {
    throw new AppError('Department with this name already exists.', 409);
  }
  const id = await departmentModel.create({ department_name, description });
  return departmentModel.findById(id);
}

async function updateDepartment(id, { department_name, description }) {
  const current = await departmentModel.findById(id);
  if (!current) {
    throw new AppError('Department not found.', 404);
  }

  const duplicate = await departmentModel.findByName(department_name);
  if (duplicate && duplicate.id !== Number(id)) {
    throw new AppError('Another department with this name already exists.', 409);
  }

  await departmentModel.update(id, { department_name, description });
  return departmentModel.findById(id);
}

async function deleteDepartment(id) {
  const current = await departmentModel.findById(id);
  if (!current) {
    throw new AppError('Department not found.', 404);
  }

  const employeeCount = await departmentModel.countEmployees(id);
  if (employeeCount > 0) {
    throw new AppError(
      'Cannot delete department with assigned employees. Reassign employees first.',
      409
    );
  }

  await departmentModel.remove(id);
  return { deletedId: Number(id) };
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};

