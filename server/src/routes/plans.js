import express from 'express';
import Plan from '../models/Plan.js';
import { executePlan } from '../services/stateService.js';
import logger from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/plans
 * List all plans with pagination and filtering
 */
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      sort = '-created_at'
    } = req.query;

    const query = {};
    if (status) {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [plans, total] = await Promise.all([
      Plan.find(query)
        .sort(sort)
        .limit(parseInt(limit))
        .skip(skip)
        .select('-plan_json.steps'), // Exclude detailed steps for list view
      Plan.countDocuments(query)
    ]);

    res.json({
      plans,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    logger.error('Failed to list plans:', error);
    res.status(500).json({
      error: 'Failed to retrieve plans',
      message: error.message
    });
  }
});

/**
 * GET /api/plans/:id
 * Get a specific plan by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    res.json(plan);
  } catch (error) {
    logger.error('Failed to get plan:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid plan ID format'
      });
    }

    res.status(500).json({
      error: 'Failed to retrieve plan',
      message: error.message
    });
  }
});

/**
 * POST /api/plans/:id/approve
 * Approve and execute a plan
 */
router.post('/:id/approve', async (req, res) => {
  try {
    const { approve } = req.body;

    if (approve !== true) {
      return res.status(400).json({
        error: 'Explicit approval required',
        message: 'Set approve: true to execute the plan'
      });
    }

    const plan = await Plan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    // Check if plan can be executed
    if (plan.status !== 'generated' && plan.status !== 'pending_approval') {
      return res.status(400).json({
        error: 'Plan cannot be executed',
        message: `Plan is in '${plan.status}' status`,
        current_status: plan.status
      });
    }

    // Update plan status
    plan.status = 'queued';
    plan.approved_by = req.user?.email || 'admin';
    plan.approved_at = new Date();
    await plan.save();

    logger.info('Plan approved', {
      planId: plan._id,
      approvedBy: plan.approved_by
    });

    // Start execution asynchronously
    executePlan(plan._id.toString()).catch(error => {
      logger.error('Plan execution failed:', error);
    });

    res.json({
      message: 'Plan approved and queued for execution',
      plan_id: plan._id,
      status: plan.status
    });

  } catch (error) {
    logger.error('Failed to approve plan:', error);
    res.status(500).json({
      error: 'Failed to approve plan',
      message: error.message
    });
  }
});

/**
 * POST /api/plans/:id/cancel
 * Cancel a plan execution
 */
router.post('/:id/cancel', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    // Can only cancel queued or executing plans
    if (!['queued', 'executing'].includes(plan.status)) {
      return res.status(400).json({
        error: 'Plan cannot be cancelled',
        message: `Plan is in '${plan.status}' status`,
        current_status: plan.status
      });
    }

    plan.status = 'cancelled';
    await plan.save();

    logger.info('Plan cancelled', { planId: plan._id });

    res.json({
      message: 'Plan cancelled',
      plan_id: plan._id,
      status: plan.status
    });

  } catch (error) {
    logger.error('Failed to cancel plan:', error);
    res.status(500).json({
      error: 'Failed to cancel plan',
      message: error.message
    });
  }
});

/**
 * DELETE /api/plans/:id
 * Delete a plan (only if not executing)
 */
router.delete('/:id', async (req, res) => {
  try {
    const plan = await Plan.findById(req.params.id);

    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    if (plan.status === 'executing') {
      return res.status(400).json({
        error: 'Cannot delete executing plan',
        message: 'Cancel the plan first, then delete it'
      });
    }

    await Plan.findByIdAndDelete(req.params.id);

    logger.info('Plan deleted', { planId: req.params.id });

    res.json({
      message: 'Plan deleted successfully',
      plan_id: req.params.id
    });

  } catch (error) {
    logger.error('Failed to delete plan:', error);
    res.status(500).json({
      error: 'Failed to delete plan',
      message: error.message
    });
  }
});

export default router;