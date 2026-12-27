import { aiService } from './ai.service.js';

export const aiController = {
  async startDraft(req, res) {
    const result = await aiService.startDraftJob(req.params.id, req.user.id, req.user.aiDailyLimit);
    res.status(202).json(result);
  },
  async latestJob(req, res) {
    res.json(await aiService.getLatestJob(req.params.id));
  },
};
