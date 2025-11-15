// server/src/routes/executions.js
import express from 'express';
import ExecutionLog from '../models/ExecutionLog.js';
import logger from '../utils/logger.js';

const router = express.Router();

// Get all logs for a plan
router.get('/:planId/logs', async (req, res) => {
  try {
    const { planId } = req.params;
    const logs = await ExecutionLog.find({ plan_id: planId }).sort({ step_index: 1, created_at: 1 });
    res.json(logs);
  } catch (err) {
    logger.error('GET /executions/:planId/logs error', err);
    res.status(500).json({ error: 'Failed to fetch execution logs' });
  }
});

export default router;
