import api from './axiosInstance';

export async function getDepartmentSummaryReportApi() {
  const { data } = await api.get('/reports/department-summary');
  return data.data.departments;
}

export async function getLeaveSummaryReportApi(params = {}) {
  const { data } = await api.get('/reports/leave-summary', { params });
  return data.data;
}

