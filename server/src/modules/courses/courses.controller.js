import { coursesService } from './courses.service.js';

export const coursesController = {
  async list(req, res) {
    res.json(await coursesService.list(req.user.id, req.validatedQuery));
  },
  async get(req, res) {
    res.json(await coursesService.get(req.params.id));
  },
  async create(req, res) {
    res.status(201).json(await coursesService.create(req.user.id, req.body));
  },
  async update(req, res) {
    res.json(await coursesService.update(req.params.id, req.body));
  },
  async remove(req, res) {
    await coursesService.remove(req.params.id);
    res.status(204).end();
  },
};
