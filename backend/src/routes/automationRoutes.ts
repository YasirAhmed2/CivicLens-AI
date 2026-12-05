import { Router, type Request, type Response } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import {
  acknowledgeAdminNotification,
  listAdminNotifications,
} from '../services/automationService.js';
import { generateDailyBriefingData } from '../services/copilotToolsService.js';
import {
  GeminiServiceError,
  generateDailyCopilotBriefing,
} from '../services/geminiService.js';

export const automationRouter = Router();
automationRouter.use(requireAuth, requireAdmin);

automationRouter.get('/notifications', (req: Request, res: Response) => {
  const includeAcknowledged = req.query.includeAcknowledged === 'true';
  const notifications = listAdminNotifications(includeAcknowledged);
  res.json({
    notifications,
    unacknowledged_count: notifications.filter((n) => !n.acknowledged).length,
  });
});

automationRouter.patch(
  '/notifications/:id/acknowledge',
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }

    const updated = acknowledgeAdminNotification({
      id,
      acknowledgedBy:
        typeof req.body?.acknowledged_by === 'string'
          ? req.body.acknowledged_by
          : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }

    res.json({ notification: updated });
  },
);

automationRouter.get('/daily-briefing', (req: Request, res: Response) => {
  const includeSample = req.query.includeSample === 'true';
  const snapshot = generateDailyBriefingData({ includeSample }, includeSample);
  res.json({ snapshot });
});

automationRouter.post(
  '/daily-briefing',
  async (req: Request, res: Response) => {
    const includeSample = req.body?.includeSample === true;
    try {
      const result = await generateDailyCopilotBriefing(includeSample);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to generate daily briefing.';
      res.status(500).json({ error: msg });
    }
  },
);
