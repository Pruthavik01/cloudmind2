import Joi from 'joi';
import logger from '../utils/logger.js';

/**
 * Validation schemas for different AWS actions
 */
const actionSchemas = {
  create_vpc: Joi.object({
    cidr_block: Joi.string()
      .pattern(/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/)
      .required()
      .messages({
        'string.pattern.base': 'cidr_block must be a valid CIDR notation (e.g., 10.0.0.0/16)'
      }),
    enable_dns_support: Joi.boolean().default(true),
    enable_dns_hostnames: Joi.boolean().default(true),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  }),

  create_subnet: Joi.object({
    vpc_id: Joi.string(),
    vpc_name: Joi.string(),
    cidr_block: Joi.string()
      .pattern(/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/)
      .required(),
    availability_zone: Joi.string().required(),
    map_public_ip: Joi.boolean().default(false),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  }).or('vpc_id', 'vpc_name'),

  create_security_group: Joi.object({
    group_name: Joi.string().required().min(1).max(255),
    description: Joi.string().required().max(255),
    vpc_id: Joi.string(),
    vpc_name: Joi.string(),
    ingress_rules: Joi.array().items(
      Joi.object({
        protocol: Joi.string().valid('tcp', 'udp', 'icmp', '-1').required(),
        port: Joi.number().integer().min(0).max(65535),
        from_port: Joi.number().integer().min(0).max(65535),
        to_port: Joi.number().integer().min(0).max(65535),
        cidr: Joi.string().pattern(/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/),
        source_security_group: Joi.string()
      }).or('port', 'from_port')
    ),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  }),

  create_ec2: Joi.object({
    ami: Joi.string().required().pattern(/^ami-[a-f0-9]+$/),
    instance_type: Joi.string()
      .required()
      .valid('t2.micro', 't2.small', 't2.medium', 't3.micro', 't3.small', 't3.medium', 't3.large'),
    key_name: Joi.string(),
    subnet_id: Joi.string(),
    security_group_ids: Joi.array().items(Joi.string()),
    security_group_name: Joi.string(),
    user_data: Joi.string(),
    iam_instance_profile: Joi.string(),
    monitoring_enabled: Joi.boolean().default(false),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  }),

  terminate_ec2: Joi.object({
    instance_id: Joi.string()
      .required()
      .pattern(/^i-[a-f0-9]+$/)
      .messages({
        'string.pattern.base': 'instance_id must be a valid EC2 instance ID (e.g., i-1234567890abcdef0)'
      })
  }),

  create_rds: Joi.object({
    db_instance_identifier: Joi.string()
      .required()
      .min(1)
      .max(63)
      .pattern(/^[a-z][a-z0-9-]*$/)
      .messages({
        'string.pattern.base': 'db_instance_identifier must start with a letter and contain only lowercase letters, numbers, and hyphens'
      }),
    db_instance_class: Joi.string()
      .required()
      .valid('db.t3.micro', 'db.t3.small', 'db.t3.medium', 'db.t4g.micro', 'db.t4g.small'),
    engine: Joi.string()
      .required()
      .valid('mysql', 'postgres', 'mariadb', 'oracle-se2', 'sqlserver-ex'),
    master_username: Joi.string().required().min(1).max(16),
    master_password: Joi.string().required().min(8).max(41),
    allocated_storage: Joi.number().integer().min(20).max(65536).required(),
    vpc_security_group_ids: Joi.array().items(Joi.string()),
    db_subnet_group_name: Joi.string(),
    publicly_accessible: Joi.boolean().default(false),
    backup_retention_period: Joi.number().integer().min(0).max(35).default(7),
    storage_encrypted: Joi.boolean().default(true),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  }),

  delete_rds: Joi.object({
    db_instance_identifier: Joi.string()
      .required()
      .pattern(/^[a-z][a-z0-9-]*$/),
    skip_final_snapshot: Joi.boolean().default(false),
    final_snapshot_identifier: Joi.string()
      .when('skip_final_snapshot', {
        is: false,
        then: Joi.required(),
        otherwise: Joi.optional()
      })
  }),

  create_alb: Joi.object({
    name: Joi.string()
      .required()
      .min(1)
      .max(32)
      .pattern(/^[a-zA-Z0-9-]+$/)
      .messages({
        'string.pattern.base': 'name must contain only alphanumeric characters and hyphens'
      }),
    subnets: Joi.array().items(Joi.string()).min(2).required().messages({
      'array.min': 'At least 2 subnets in different availability zones are required'
    }),
    security_groups: Joi.array().items(Joi.string()),
    scheme: Joi.string().valid('internet-facing', 'internal').default('internet-facing'),
    ip_address_type: Joi.string().valid('ipv4', 'dualstack').default('ipv4'),
    tags: Joi.object().pattern(Joi.string(), Joi.string())
  })
};

/**
 * Plan JSON schema
 */
const planSchema = Joi.object({
  plan_name: Joi.string().required().min(3).max(100),
  steps: Joi.array()
    .items(
      Joi.object({
        action: Joi.string()
          .required()
          .valid(...Object.keys(actionSchemas))
          .messages({
            'any.only': `action must be one of: ${Object.keys(actionSchemas).join(', ')}`
          }),
        args: Joi.object().required()
      })
    )
    .min(1)
    .required()
    .messages({
      'array.min': 'Plan must have at least one step'
    }),
  cost_estimate_usd: Joi.number().min(0).default(0)
});

/**
 * Validate a complete plan
 */
export function validatePlan(planJson) {
  const validation = {
    ok: true,
    errors: [],
    warnings: []
  };

  try {
    // Validate plan structure
    const { error: planError } = planSchema.validate(planJson, { abortEarly: false });
    
    if (planError) {
      validation.ok = false;
      validation.errors.push(...planError.details.map(d => d.message));
      logger.error('Plan structure validation failed', { errors: validation.errors });
      return validation;
    }

    // Validate each step
    for (let i = 0; i < planJson.steps.length; i++) {
      const step = planJson.steps[i];
      const schema = actionSchemas[step.action];

      if (!schema) {
        validation.ok = false;
        validation.errors.push(`Step ${i + 1}: Unknown action '${step.action}'`);
        continue;
      }

      const { error: stepError } = schema.validate(step.args, { abortEarly: false });
      
      if (stepError) {
        validation.ok = false;
        stepError.details.forEach(detail => {
          validation.errors.push(`Step ${i + 1} (${step.action}): ${detail.message}`);
        });
      }

      // Add warnings for destructive actions
      if (['terminate_ec2', 'delete_rds'].includes(step.action)) {
        validation.warnings.push(
          `Step ${i + 1}: Destructive action '${step.action}' requires careful review`
        );
      }

      // Warn about public accessibility
      if (step.action === 'create_rds' && step.args.publicly_accessible) {
        validation.warnings.push(
          `Step ${i + 1}: RDS instance will be publicly accessible. Consider security implications.`
        );
      }

      // Warn about missing key pair for EC2
      if (step.action === 'create_ec2' && !step.args.key_name) {
        validation.warnings.push(
          `Step ${i + 1}: EC2 instance created without key pair. SSH access will not be possible.`
        );
      }
    }

    // Check for logical dependencies
    validateDependencies(planJson, validation);

  } catch (error) {
    validation.ok = false;
    validation.errors.push(`Validation error: ${error.message}`);
    logger.error('Plan validation exception', { error: error.message });
  }

  logger.info('Plan validation completed', {
    ok: validation.ok,
    errorCount: validation.errors.length,
    warningCount: validation.warnings.length
  });

  return validation;
}

/**
 * Validate logical dependencies between steps
 */
function validateDependencies(plan, validation) {
  const createdResources = {
    vpcs: new Set(),
    subnets: new Set(),
    security_groups: new Set()
  };

  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];

    switch (step.action) {
      case 'create_vpc':
        if (step.args.tags?.Name) {
          createdResources.vpcs.add(step.args.tags.Name);
        }
        break;

      case 'create_subnet':
        if (!step.args.vpc_id && !step.args.vpc_name) {
          validation.warnings.push(
            `Step ${i + 1}: Subnet creation without explicit VPC reference may fail`
          );
        } else if (step.args.vpc_name && !createdResources.vpcs.has(step.args.vpc_name)) {
          validation.warnings.push(
            `Step ${i + 1}: References VPC '${step.args.vpc_name}' which may not exist`
          );
        }
        break;

      case 'create_security_group':
        if (step.args.group_name) {
          createdResources.security_groups.add(step.args.group_name);
        }
        break;

      case 'create_ec2':
        if (step.args.security_group_name && 
            !createdResources.security_groups.has(step.args.security_group_name)) {
          validation.warnings.push(
            `Step ${i + 1}: References security group '${step.args.security_group_name}' which may not exist`
          );
        }
        break;
    }
  }
}

/**
 * Validate a single action
 */
export function validateAction(action, args) {
  const schema = actionSchemas[action];
  
  if (!schema) {
    return {
      ok: false,
      error: `Unknown action: ${action}`
    };
  }

  const { error } = schema.validate(args);
  
  if (error) {
    return {
      ok: false,
      error: error.details.map(d => d.message).join('; ')
    };
  }

  return { ok: true };
}

export default {
  validatePlan,
  validateAction,
  actionSchemas
};