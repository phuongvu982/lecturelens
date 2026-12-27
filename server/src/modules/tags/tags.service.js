import { AppError } from '../../utils/AppError.js';
import { tagsRepository } from './tags.repository.js';

export const tagsService = {
  async list(ownerId, queryParams) {
    const { data, total } = await tagsRepository.listByOwner(ownerId, queryParams);
    return { data, page: queryParams.page, limit: queryParams.limit, total };
  },

  async create(ownerId, { name }) {
    try {
      const id = await tagsRepository.create(ownerId, name);
      return tagsRepository.findById(id);
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'TAG_EXISTS', `Thẻ "${name}" đã tồn tại`);
      }
      throw err;
    }
  },

  async update(id, { name }) {
    try {
      await tagsRepository.update(id, name);
      return tagsRepository.findById(id);
    } catch (err) {
      if (err?.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'TAG_EXISTS', `Thẻ "${name}" đã tồn tại`);
      }
      throw err;
    }
  },

  async remove(id) {
    await tagsRepository.remove(id);
  },
};
