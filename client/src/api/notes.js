import http from './http.js';

export const notesApi = {
  list: (params) => http.get('/notes', { params }).then((r) => r.data),
  get: (id) => http.get(`/notes/${id}`).then((r) => r.data),
  createForLesson: (lessonId, body) => http.post(`/lessons/${lessonId}/notes`, body).then((r) => r.data),
  update: (id, body) => http.patch(`/notes/${id}`, body).then((r) => r.data),
  updateReviewStatus: (id, review_status) =>
    http.patch(`/notes/${id}/review-status`, { review_status }).then((r) => r.data),
  updateMastery: (id, mastery_status) =>
    http.patch(`/notes/${id}/mastery`, { mastery_status }).then((r) => r.data),
  listReviewLogs: (id) => http.get(`/notes/${id}/review-logs`).then((r) => r.data),
  remove: (id) => http.delete(`/notes/${id}`),
};
