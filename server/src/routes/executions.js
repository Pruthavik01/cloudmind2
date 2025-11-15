import express from 'express';
import ExecutionLog from '../models/ExecutionLog.js';
import Plan from '../models/Plan.js';
import logger from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/executions/:planId/logs
 * Get execution logs for a specific plan
 */
router.get('/:planId/logs', async (req, res) => {
  try {
    const { planId } = req.params;

    // Verify plan exists
    const plan = await Plan.findById(planId);
    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    // Get all logs for this plan, sorted by step index
    const logs = await ExecutionLog.find({ plan_id: planId })
      .sort('step_index')
      .lean();

    res.json({
      plan_id: planId,
      plan_name: plan.plan_name,
      plan_status: plan.status,
      logs,
      total_logs: logs.length
    });

  } catch (error) {
    logger.error('Failed to get execution logs:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid plan ID format'
      });
    }

    res.status(500).json({
      error: 'Failed to retrieve execution logs',
      message: error.message
    });
  }
});

/**
 * GET /api/executions/:planId/summary
 * Get execution summary with statistics
 */
router.get('/:planId/summary', async (req, res) => {
  try {
    const { planId } = req.params;

    const [plan, logs] = await Promise.all([
      Plan.findById(planId),
      ExecutionLog.find({ plan_id: planId })
    ]);

    if (!plan) {
      return res.status(404).json({
        error: 'Plan not found'
      });
    }

    // Calculate statistics
    const summary = {
      plan_id: planId,
      plan_name: plan.plan_name,
      status: plan.status,
      total_steps: plan.plan_json.steps.length,
      completed: logs.filter(l => l.status === 'success').length,
      failed: logs.filter(l => l.status === 'failed').length,
      running: logs.filter(l => l.status === 'running').length,
      total_duration_ms: logs.reduce((sum, log) => sum + (log.duration_ms || 0), 0),
      resources_created: logs
        .filter(l => l.resource_id && l.status === 'success')
        .map(l => l.resource_id),
      errors: logs
        .filter(l => l.status === 'failed')
        .map(l => ({
          step: l.step_index,
          action: l.step_action,
          error: l.error?.message
        })),
      execution_started_at: plan.execution_started_at,
      execution_completed_at: plan.execution_completed_at
    };

    res.json(summary);

  } catch (error) {
    logger.error('Failed to get execution summary:', error);
    res.status(500).json({
      error: 'Failed to retrieve execution summary',
      message: error.message
    });
  }
});

/**
 * GET /api/executions/:planId/logs/:stepIndex
 * Get logs for a specific step
 */
router.get('/:planId/logs/:stepIndex', async (req, res) => {
  try {
    const { planId, stepIndex } = req.params;

    const log = await ExecutionLog.findOne({
      plan_id: planId,
      step_index: parseInt(stepIndex)
    });

    if (!log) {
      return res.status(404).json({
        error: 'Log not found',
        message: `No log found for step ${stepIndex}`
      });
    }

    res.json(log);

  } catch (error) {
    logger.error('Failed to get step log:', error);
    res.status(500).json({
      error: 'Failed to retrieve step log',
      message: error.message
    });
  }
});

export default router;