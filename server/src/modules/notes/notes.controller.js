import { notesService } from './notes.service.js';

export const notesController = {
  async list(req, res) {
    res.json(await notesService.list(req.user.id, req.validatedQuery));
  },
  async get(req, res) {
    res.json(await notesService.get(req.params.id));
  },
  async createForLesson(req, res) {
    res.status(201).json(await notesService.createManual(req.user.id, req.params.id, req.body));
  },
  async update(req, res) {
    res.json(await notesService.update(req.user.id, req.params.id, req.body));
  },
  async updateReviewStatus(req, res) {
    res.json(await notesService.updateReviewStatus(req.params.id, req.body));
  },
  async approveAllDrafts(req, res) {
    res.json(await notesService.approveAllDrafts(req.params.id));
  },
  async updateMastery(req, res) {
    res.json(await notesService.updateMastery(req.params.id, req.user.id, req.body));
  },
  async listReviewLogs(req, res) {
    res.json(await notesService.listReviewLogs(req.params.id));
  },
  async remove(req, res) {
    await notesService.remove(req.params.id);
    res.status(204).end();
  },
  async exportMarkdown(req, res) {
    const { filename, markdown } = await notesService.exportLessonMarkdown(req.params.id);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(markdown);
  },
};
