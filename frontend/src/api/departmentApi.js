import api from './axiosInstance';

export async function getDepartmentsApi() {
  const { data } = await api.get('/departments');
  return data.data.departments;
}

export async function createDepartmentApi(payload) {
  const { data } = await api.post('/departments', payload);
  return data.data.department;
}

export async function updateDepartmentApi(id, payload) {
  const { data } = await api.put(`/departments/${id}`, payload);
  return data.data.department;
}

export async function deleteDepartmentApi(id) {
  const { data } = await api.delete(`/departments/${id}`);
  return data.data;
}

