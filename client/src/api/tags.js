import http from './http.js';

export const tagsApi = {
  list: (params) => http.get('/tags', { params }).then((r) => r.data),
  create: (body) => http.post('/tags', body).then((r) => r.data),
  update: (id, body) => http.patch(`/tags/${id}`, body).then((r) => r.data),
  remove: (id) => http.delete(`/tags/${id}`),
};
