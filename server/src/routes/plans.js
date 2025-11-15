// server/src/routes/plans.js
import express from 'express';
import Plan from '../models/Plan.js';
import { executePlan } from '../services/stateService.js';
import logger from '../utils/logger.js';
import config from '../config.js';

const router = express.Router();

// List plans with optional filters
router.get('/', async (req, res) => {
  try {
    const { status, created_by, limit = 50 } = req.query;
    const q = {};
    if (status) q.status = status;
    if (created_by) q.created_by = created_by;
    const plans = await Plan.find(q).sort({ created_at: -1 }).limit(parseInt(limit, 10));
    res.json(plans);
  } catch (err) {
    logger.error('GET /plans error', err);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

// Get plan by id
router.get('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    res.json(plan);
  } catch (err) {
    logger.error('GET /plans/:id error', err);
    res.status(500).json({ error: 'Failed to fetch plan' });
  }
});

// Approve and execute plan
router.post('/:id/approve', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    // Cannot approve if not generated
    if (plan.status !== 'generated' && plan.status !== 'pending_approval') {
      return res.status(400).json({ error: `Plan cannot be approved in status ${plan.status}` });
    }

    // Mark queued and save approver info
    plan.status = 'queued';
    plan.approved_by = req.user?.email || 'admin';
    plan.approved_at = new Date();
    await plan.save();

    // Kick off execution asynchronously (do not await here)
    executePlan(plan._id).catch(err => {
      logger.error('Async plan execution failed', err);
    });

    res.json({ success: true, message: 'Plan approved and queued for execution', plan_id: plan._id });
  } catch (err) {
    logger.error('POST /plans/:id/approve error', err);
    res.status(500).json({ error: 'Failed to approve plan' });
  }
});

// Cancel a queued/executing plan (best-effort)
router.post('/:id/cancel', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    if (plan.status !== 'queued' && plan.status !== 'executing') {
      return res.status(400).json({ error: `Plan cannot be cancelled in status ${plan.status}` });
    }

    // Best-effort: set status to cancelled; long-running actions may still complete
    plan.status = 'cancelled';
    plan.execution_completed_at = new Date();
    await plan.save();

    res.json({ success: true, message: 'Plan cancelled (best-effort)' });
  } catch (err) {
    logger.error('POST /plans/:id/cancel error', err);
    res.status(500).json({ error: 'Failed to cancel plan' });
  }
});

export default router;
