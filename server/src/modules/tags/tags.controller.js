import { tagsService } from './tags.service.js';

export const tagsController = {
  async list(req, res) {
    res.json(await tagsService.list(req.user.id, req.validatedQuery));
  },
  async create(req, res) {
    res.status(201).json(await tagsService.create(req.user.id, req.body));
  },
  async update(req, res) {
    res.json(await tagsService.update(req.params.id, req.body));
  },
  async remove(req, res) {
    await tagsService.remove(req.params.id);
    res.status(204).end();
  },
};
