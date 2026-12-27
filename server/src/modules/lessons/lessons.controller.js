import { lessonsService } from './lessons.service.js';

export const lessonsController = {
  async listByCourse(req, res) {
    res.json(await lessonsService.listByCourse(req.params.courseId, req.validatedQuery));
  },
  async create(req, res) {
    res.status(201).json(await lessonsService.create(req.params.courseId, req.body, req.file));
  },
  async getDetail(req, res) {
    res.json(await lessonsService.getDetail(req.params.id));
  },
  async update(req, res) {
    res.json(await lessonsService.update(req.params.id, req.body));
  },
  async remove(req, res) {
    await lessonsService.remove(req.params.id);
    res.status(204).end();
  },
};
