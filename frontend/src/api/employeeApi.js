import api from './axiosInstance';

export async function getEmployeesApi(params = {}) {
  const { data } = await api.get('/employees', { params });
  return {
    employees: data.data.employees,
    pagination: data.meta?.pagination,
  };
}

export async function getEmployeeByIdApi(id) {
  const { data } = await api.get(`/employees/${id}`);
  return data.data.employee;
}

export async function createEmployeeApi(payload) {
  const { data } = await api.post('/employees', payload);
  return data.data.employee;
}

export async function updateEmployeeApi(id, payload) {
  const { data } = await api.put(`/employees/${id}`, payload);
  return data.data.employee;
}

export async function deleteEmployeeApi(id) {
  const { data } = await api.delete(`/employees/${id}`);
  return data.data;
}

