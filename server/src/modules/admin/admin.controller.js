import { adminService } from './admin.service.js';

export const adminController = {
  async listUsers(req, res) {
    res.json(await adminService.listUsers(req.validatedQuery));
  },
  async updateUserStatus(req, res) {
    res.json(await adminService.updateUserStatus(req.user.id, req.params.id, req.body));
  },
  async updateUserQuota(req, res) {
    res.json(await adminService.updateUserQuota(req.params.id, req.body));
  },
  async getStats(_req, res) {
    res.json(await adminService.getStats());
  },
};
