import { dashboardRepository } from './dashboard.repository.js';

export const dashboardService = {
  async getSummary(userId, aiDailyLimit) {
    return dashboardRepository.getSummary(userId, aiDailyLimit);
  },
};
