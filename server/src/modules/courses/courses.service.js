import { coursesRepository } from './courses.repository.js';

export const coursesService = {
  async list(ownerId, queryParams) {
    const { data, total } = await coursesRepository.listByOwner(ownerId, queryParams);
    return { data, page: queryParams.page, limit: queryParams.limit, total };
  },

  async get(id) {
    return coursesRepository.findById(id);
  },

  async create(ownerId, input) {
    const id = await coursesRepository.create(ownerId, input);
    return coursesRepository.findById(id);
  },

  async update(id, input) {
    await coursesRepository.update(id, input);
    return coursesRepository.findById(id);
  },

  async remove(id) {
    await coursesRepository.remove(id);
  },
};
