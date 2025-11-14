import Plan from '../models/Plan.js';
import ExecutionLog from '../models/ExecutionLog.js';
import { executeAction } from './awsService.js';
import { emitExecutionLog, emitExecutionStatus } from '../utils/socket.js';
import config from '../config.js';
import logger from '../utils/logger.js';

export const executePlan = async (planId) => {
  try {
    const plan = await Plan.findById(planId);
    
    if (!plan) {
      throw new Error('Plan not found');
    }
    
    if (plan.status !== 'queued' && plan.status !== 'pending_approval') {
      throw new Error(`Plan cannot be executed in status: ${plan.status}`);
    }
    
    // Update plan status
    plan.status = 'executing';
    plan.execution_started_at = new Date();
    await plan.save();
    
    emitExecutionStatus(planId, { status: 'executing', progress: 0 });
    
    const steps = plan.plan_json.steps;
    const totalSteps = steps.length;
    let completedSteps = 0;
    let hasErrors = false;
    
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const startTime = Date.now();
      
      // Create execution log entry
      const logEntry = await ExecutionLog.create({
        plan_id: planId,
        step_index: i,
        step_action: step.action,
        args: step.args,
        status: 'running',
        dry_run: config.dryRun
      });
      
      // Emit log start
      emitExecutionLog(planId, {
        ...logEntry.toObject(),
        message: `Executing step ${i + 1}/${totalSteps}: ${step.action}`
      });
      
      try {
        // Execute the action
        const result = await executeAction(
          step.action,
          step.args,
          planId,
          config.dryRun
        );
        
        const duration = Date.now() - startTime;
        
        // Update log entry
        logEntry.status = 'success';
        logEntry.aws_response = result;
        logEntry.duration_ms = duration;
        
        if (result.InstanceId) {
          logEntry.resource_id = result.InstanceId;
        } else if (result.Instances && result.Instances[0]) {
          logEntry.resource_id = result.Instances[0].InstanceId;
        } else if (result.VpcId) {
          logEntry.resource_id = result.VpcId;
        } else if (result.SubnetId) {
          logEntry.resource_id = result.SubnetId;
        } else if (result.GroupId) {
          logEntry.resource_id = result.GroupId;
        }
        
        await logEntry.save();
        
        completedSteps++;
        const progress = Math.round((completedSteps / totalSteps) * 100);
        
        // Emit success
        emitExecutionLog(planId, {
          ...logEntry.toObject(),
          message: `✓ Step ${i + 1}/${totalSteps} completed successfully`,
          progress
        });
        
        emitExecutionStatus(planId, { status: 'executing', progress });
        
        logger.info(`Step ${i} completed successfully`, { 
          planId, 
          action: step.action, 
          duration 
        });
        
      } catch (error) {
        const duration = Date.now() - startTime;
        
        // Update log entry with error
        logEntry.status = 'failed';
        logEntry.error = {
          message: error.message,
          code: error.Code || error.code,
          stack: error.stack
        };
        logEntry.duration_ms = duration;
        await logEntry.save();
        
        hasErrors = true;
        
        // Emit error
        emitExecutionLog(planId, {
          ...logEntry.toObject(),
          message: `✗ Step ${i + 1}/${totalSteps} failed: ${error.message}`
        });
        
        logger.error(`Step ${i} failed`, { 
          planId, 
          action: step.action, 
          error: error.message 
        });
        
        // Stop execution on error
        plan.status = 'failed';
        plan.error_message = `Failed at step ${i + 1}: ${error.message}`;
        plan.execution_completed_at = new Date();
        await plan.save();
        
        emitExecutionStatus(planId, { 
          status: 'failed', 
          error: error.message,
          progress: Math.round((i / totalSteps) * 100)
        });
        
        return {
          success: false,
          completedSteps: i,
          totalSteps,
          error: error.message
        };
      }
    }
    
    // All steps completed
    plan.status = hasErrors ? 'failed' : 'completed';
    plan.execution_completed_at = new Date();
    await plan.save();
    
    emitExecutionStatus(planId, { 
      status: hasErrors ? 'failed' : 'completed',
      progress: 100
    });
    
    logger.info('Plan execution completed', { 
      planId, 
      status: plan.status, 
      completedSteps, 
      totalSteps 
    });
    
    return {
      success: !hasErrors,
      completedSteps,
      totalSteps
    };
    
  } catch (error) {
    logger.error('Plan execution error:', error);
    
    // Update plan status
    await Plan.findByIdAndUpdate(planId, {
      status: 'failed',
      error_message: error.message,
      execution_completed_at: new Date()
    });
    
    emitExecutionStatus(planId, { 
      status: 'failed', 
      error: error.message 
    });
    
    throw error;
  }
};

export default { executePlan };