import express from 'express';
import { generatePlan } from '../services/llmService.js';
import { validatePlan } from '../services/planValidator.js';
import Plan from '../models/Plan.js';
import logger from '../utils/logger.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const { prompt } = req.body;
    
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({
        error: 'Prompt is required and must be a non-empty string'
      });
    }
    
    logger.info('Received prompt request', { promptLength: prompt.length });
    
    // Generate plan using LLM
    const llmResult = await generatePlan(prompt);
    
    if (!llmResult.success) {
      return res.status(500).json({
        error: 'Failed to generate plan',
        details: llmResult.error,
        message: llmResult.details
      });
    }
    
    const planJson = llmResult.plan;
    
    // Validate the generated plan
    const validation = validatePlan(planJson);
    
    // Store the plan in database
    const plan = await Plan.create({
      plan_name: planJson.plan_name,
      prompt,
      model: llmResult.model,
      plan_json: planJson,
      validation,
      cost_estimate_usd: planJson.cost_estimate_usd || 0,
      status: 'generated',
      created_by: req.user?.email || 'admin' // If auth is implemented
    });
    
    logger.info('Plan created', { 
      planId: plan._id, 
      planName: plan.plan_name,
      isValid: validation.ok 
    });
    
    res.status(201).json({
      plan_id: plan._id,
      plan: planJson,
      validation,
      status: plan.status,
      created_at: plan.created_at
    });
    
  } catch (error) {
    logger.error('Prompt endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

export default router;