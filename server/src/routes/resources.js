import express from 'express';
import Resource from '../models/Resource.js';
import logger from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/resources
 * List all tracked resources with filtering
 */
router.get('/', async (req, res) => {
  try {
    const {
      type,
      status = 'active',
      plan_id,
      page = 1,
      limit = 50
    } = req.query;

    const query = {};
    
    if (type) {
      query.resource_type = type;
    }
    
    if (status !== 'all') {
      query.status = status;
    }
    
    if (plan_id) {
      query.plan_origin = plan_id;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [resources, total] = await Promise.all([
      Resource.find(query)
        .sort('-created_at')
        .limit(parseInt(limit))
        .skip(skip)
        .populate('plan_origin', 'plan_name'),
      Resource.countDocuments(query)
    ]);

    res.json({
      resources,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    logger.error('Failed to list resources:', error);
    res.status(500).json({
      error: 'Failed to retrieve resources',
      message: error.message
    });
  }
});

/**
 * GET /api/resources/stats/summary
 * Get resource statistics
 */
router.get('/stats/summary', async (req, res) => {
  try {
    const stats = await Resource.getStats();
    
    res.json(stats);

  } catch (error) {
    logger.error('Failed to get resource stats:', error);
    res.status(500).json({
      error: 'Failed to retrieve resource statistics',
      message: error.message
    });
  }
});

/**
 * GET /api/resources/:id
 * Get a specific resource by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id)
      .populate('plan_origin', 'plan_name prompt created_at');

    if (!resource) {
      return res.status(404).json({
        error: 'Resource not found'
      });
    }

    res.json(resource);

  } catch (error) {
    logger.error('Failed to get resource:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid resource ID format'
      });
    }

    res.status(500).json({
      error: 'Failed to retrieve resource',
      message: error.message
    });
  }
});

/**
 * GET /api/resources/aws/:resourceId
 * Get resource by AWS resource ID
 */
router.get('/aws/:resourceId', async (req, res) => {
  try {
    const resource = await Resource.findOne({
      resource_id: req.params.resourceId
    }).populate('plan_origin', 'plan_name');

    if (!resource) {
      return res.status(404).json({
        error: 'Resource not found',
        message: `No resource found with ID: ${req.params.resourceId}`
      });
    }

    res.json(resource);

  } catch (error) {
    logger.error('Failed to get resource by AWS ID:', error);
    res.status(500).json({
      error: 'Failed to retrieve resource',
      message: error.message
    });
  }
});

/**
 * PATCH /api/resources/:id/status
 * Update resource status (for manual sync)
 */
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;

    if (!['active', 'terminated', 'failed', 'unknown'].includes(status)) {
      return res.status(400).json({
        error: 'Invalid status',
        message: 'Status must be one of: active, terminated, failed, unknown'
      });
    }

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { status, last_synced_at: new Date() },
      { new: true }
    );

    if (!resource) {
      return res.status(404).json({
        error: 'Resource not found'
      });
    }

    logger.info('Resource status updated', {
      resourceId: resource._id,
      awsId: resource.resource_id,
      status
    });

    res.json(resource);

  } catch (error) {
    logger.error('Failed to update resource status:', error);
    res.status(500).json({
      error: 'Failed to update resource status',
      message: error.message
    });
  }
});

/**
 * DELETE /api/resources/:id
 * Delete a resource record (does not delete AWS resource)
 */
router.delete('/:id', async (req, res) => {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.id);

    if (!resource) {
      return res.status(404).json({
        error: 'Resource not found'
      });
    }

    logger.info('Resource record deleted', {
      resourceId: req.params.id,
      awsId: resource.resource_id
    });

    res.json({
      message: 'Resource record deleted',
      resource_id: req.params.id,
      note: 'This only removed the tracking record. The AWS resource may still exist.'
    });

  } catch (error) {
    logger.error('Failed to delete resource:', error);
    res.status(500).json({
      error: 'Failed to delete resource',
      message: error.message
    });
  }
});

export default router;