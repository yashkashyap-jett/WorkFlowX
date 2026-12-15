import api from './axiosInstance';

export async function submitLeaveApi(payload) {
  const { data } = await api.post('/leaves', payload);
  return data.data.leaveRequest;
}

export async function getMyLeavesApi(params = {}) {
  const { data } = await api.get('/leaves/my-requests', { params });
  return {
    leaveRequests: data.data.leaveRequests,
    balances: data.data.balances,
    pagination: data.meta?.pagination,
  };
}

export async function getLeavesApi(params = {}) {
  const { data } = await api.get('/leaves', { params });
  return {
    leaveRequests: data.data.leaveRequests,
    pagination: data.meta?.pagination,
  };
}

export async function getLeaveByIdApi(id) {
  const { data } = await api.get(`/leaves/${id}`);
  return data.data.leaveRequest;
}

export async function approveLeaveApi(id, remarks) {
  const { data } = await api.patch(`/leaves/${id}/approve`, { remarks });
  return data.data.leaveRequest;
}

export async function rejectLeaveApi(id, remarks) {
  const { data } = await api.patch(`/leaves/${id}/reject`, { remarks });
  return data.data.leaveRequest;
}

export async function cancelLeaveApi(id) {
  const { data } = await api.patch(`/leaves/${id}/cancel`);
  return data.data.leaveRequest;
}

