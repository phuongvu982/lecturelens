import http from './http.js';

export const lessonsApi = {
  listByCourse: (courseId, params) => http.get(`/courses/${courseId}/lessons`, { params }).then((r) => r.data),
  create: (courseId, formData) =>
    http
      .post(`/courses/${courseId}/lessons`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  getDetail: (id) => http.get(`/lessons/${id}`).then((r) => r.data),
  update: (id, body) => http.patch(`/lessons/${id}`, body).then((r) => r.data),
  remove: (id) => http.delete(`/lessons/${id}`),
  startAiDraft: (id) => http.post(`/lessons/${id}/ai-draft`).then((r) => r.data),
  getLatestAiJob: (id) => http.get(`/lessons/${id}/ai-jobs/latest`).then((r) => r.data),
  approveAllDrafts: (id) => http.post(`/lessons/${id}/notes/approve-all`).then((r) => r.data),
  exportMarkdown: async (id) => {
    const res = await http.get(`/lessons/${id}/export-markdown`, { responseType: 'blob' });
    const disposition = res.headers['content-disposition'] || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : `lecturelens-lesson-${id}.md`;
    return { blob: res.data, filename };
  },
};
