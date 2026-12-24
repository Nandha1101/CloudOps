import * as dashboardService from "./dashboard.service.js";

export async function getStats(req, res) {
  const stats = await dashboardService.getDashboardStats(req.user);
  res.json({ success: true, data: { stats } });
}
