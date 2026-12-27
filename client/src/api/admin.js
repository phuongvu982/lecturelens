import http from './http.js';

export const adminApi = {
  stats: () => http.get('/admin/stats').then((r) => r.data),
  listUsers: (params) => http.get('/admin/users', { params }).then((r) => r.data),
  updateUserStatus: (id, is_active) => http.patch(`/admin/users/${id}/status`, { is_active }).then((r) => r.data),
  updateUserQuota: (id, ai_daily_limit) =>
    http.patch(`/admin/users/${id}/quota`, { ai_daily_limit }).then((r) => r.data),
};
