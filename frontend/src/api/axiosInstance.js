import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('workflowx_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred.';

    if (status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('workflowx_token');
      localStorage.removeItem('workflowx_user');
      window.dispatchEvent(new CustomEvent('workflowx:unauthorized'));
    }

    const normalized = new Error(message);
    normalized.status = status;
    normalized.errors = error.response?.data?.errors || null;
    return Promise.reject(normalized);
  }
);

export default axiosInstance;

