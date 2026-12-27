import http from './http.js';

export const dashboardApi = {
  summary: () => http.get('/dashboard/summary').then((r) => r.data),
};
