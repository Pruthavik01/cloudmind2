// server/src/services/planValidator.js
import { z } from 'zod';

// Define allowed actions
const allowedActions = [
  'create_vpc','create_subnet','create_security_group',
  'create_ec2','terminate_ec2','create_rds','delete_rds','create_alb'
];

const StepSchema = z.object({
  action: z.enum(allowedActions),
  args: z.record(z.any())
});

const PlanSchema = z.object({
  plan_name: z.string().min(3),
  steps: z.array(StepSchema).min(1),
  cost_estimate_usd: z.number().nonnegative().optional()
});

export function validatePlan(planObj) {
  const result = { ok: false, errors: [], warnings: [] };

  const parsed = PlanSchema.safeParse(planObj);
  if (!parsed.success) {
    result.errors = parsed.error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
    return result;
  }

  // Additional semantic checks per-step
  for (let i = 0; i < planObj.steps.length; i++) {
    const step = planObj.steps[i];
    const action = step.action;
    const args = step.args || {};

    if (action === 'create_ec2') {
      if (!args.ami) result.errors.push(`steps[${i}].args.ami is required for create_ec2`);
      if (!args.instance_type) result.errors.push(`steps[${i}].args.instance_type is required for create_ec2`);
    }

    if (action === 'create_subnet') {
      if (!args.cidr_block) result.errors.push(`steps[${i}].args.cidr_block is required for create_subnet`);
      // vpc_id OR vpc_name must be provided
      if (!args.vpc_id && !args.vpc_name) result.errors.push(`steps[${i}].args.vpc_id or vpc_name required for create_subnet`);
    }

    if (action === 'create_security_group') {
      if (!args.group_name) result.warnings.push(`steps[${i}].args.group_name not provided; AWS will generate a name`);
    }

    if (action === 'terminate_ec2') {
      if (!args.instance_id && !args.instance_tag) result.errors.push(`steps[${i}].args.instance_id or instance_tag required for terminate_ec2`);
    }
  }

  result.ok = result.errors.length === 0;
  return result;
}
