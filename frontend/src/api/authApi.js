import api from './axiosInstance';

export async function loginApi(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  return data.data;
}

export async function logoutApi() {
  const { data } = await api.post('/auth/logout');
  return data.data;
}

export async function getMeApi() {
  const { data } = await api.get('/auth/me');
  return data.data.user;
}

