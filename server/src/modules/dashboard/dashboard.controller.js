import { dashboardService } from './dashboard.service.js';

export const dashboardController = {
  async getSummary(req, res) {
    res.json(await dashboardService.getSummary(req.user.id, req.user.aiDailyLimit));
  },
};
