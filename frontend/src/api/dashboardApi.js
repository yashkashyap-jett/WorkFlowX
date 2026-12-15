import api from './axiosInstance';

export async function getAdminDashboardApi() {
  const { data } = await api.get('/dashboard/admin');
  return data.data;
}

export async function getManagerDashboardApi() {
  const { data } = await api.get('/dashboard/manager');
  return data.data;
}

export async function getEmployeeDashboardApi() {
  const { data } = await api.get('/dashboard/employee');
  return data.data;
}

