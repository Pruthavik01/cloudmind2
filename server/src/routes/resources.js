// server/src/routes/resources.js
import express from 'express';
import Resource from '../models/Resource.js';
import logger from '../utils/logger.js';

const router = express.Router();

// List resources with optional filters
router.get('/', async (req, res) => {
  try {
    const { type, status, limit = 100 } = req.query;
    const q = {};
    if (type) q.resource_type = type;
    if (status) q.status = status;
    const resources = await Resource.find(q).sort({ created_at: -1 }).limit(parseInt(limit, 10));
    res.json(resources);
  } catch (err) {
    logger.error('GET /resources error', err);
    res.status(500).json({ error: 'Failed to fetch resources' });
  }
});

// Get resource by id
router.get('/:id', async (req, res) => {
  try {
    const resource = await Resource.findOne({ resource_id: req.params.id });
    if (!resource) return res.status(404).json({ error: 'Resource not found' });
    res.json(resource);
  } catch (err) {
    logger.error('GET /resources/:id error', err);
    res.status(500).json({ error: 'Failed to fetch resource' });
  }
});

export default router;
