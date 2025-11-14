import { 
  EC2Client, 
  RunInstancesCommand, 
  TerminateInstancesCommand,
  CreateVpcCommand,
  CreateSubnetCommand,
  CreateSecurityGroupCommand,
  AuthorizeSecurityGroupIngressCommand,
  DescribeVpcsCommand,
  DescribeSecurityGroupsCommand
} from '@aws-sdk/client-ec2';
import { 
  RDSClient, 
  CreateDBInstanceCommand, 
  DeleteDBInstanceCommand 
} from '@aws-sdk/client-rds';
import { 
  ElasticLoadBalancingV2Client, 
  CreateLoadBalancerCommand 
} from '@aws-sdk/client-elastic-load-balancing-v2';
import config from '../config.js';
import logger from '../utils/logger.js';
import Resource from '../models/Resource.js';

// Initialize AWS clients
const ec2Client = new EC2Client({
  region: config.aws.region,
  credentials: config.aws.accessKeyId && config.aws.secretAccessKey ? {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey
  } : undefined
});

const rdsClient = new RDSClient({
  region: config.aws.region,
  credentials: config.aws.accessKeyId && config.aws.secretAccessKey ? {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey
  } : undefined
});

const elbClient = new ElasticLoadBalancingV2Client({
  region: config.aws.region,
  credentials: config.aws.accessKeyId && config.aws.secretAccessKey ? {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey
  } : undefined
});

// Helper to track resources
const trackResource = async (type, id, metadata, planId) => {
  try {
    const resource = await Resource.create({
      resource_type: type,
      resource_id: id,
      resource_name: metadata.name || id,
      metadata,
      plan_origin: planId,
      status: 'active'
    });
    logger.info(`Tracked resource: ${type} ${id}`);
    return resource;
  } catch (error) {
    logger.error('Failed to track resource:', error);
  }
};

// Action executors
export const executeAction = async (action, args, planId, dryRun = true) => {
  const executor = actionExecutors[action];
  
  if (!executor) {
    throw new Error(`Unknown action: ${action}`);
  }
  
  logger.info(`Executing action: ${action}`, { args, dryRun });
  
  if (dryRun) {
    return {
      dry_run: true,
      action,
      message: `DRY RUN: Would execute ${action}`,
      simulated_result: executor.simulate ? executor.simulate(args) : {}
    };
  }
  
  return await executor.execute(args, planId);
};

const actionExecutors = {
  create_vpc: {
    simulate: (args) => ({
      VpcId: `vpc-simulated-${Date.now()}`,
      CidrBlock: args.cidr_block,
      State: 'available'
    }),
    execute: async (args, planId) => {
      const command = new CreateVpcCommand({
        CidrBlock: args.cidr_block,
        TagSpecifications: args.tags ? [{
          ResourceType: 'vpc',
          Tags: Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value }))
        }] : undefined
      });
      
      const response = await ec2Client.send(command);
      const vpcId = response.Vpc.VpcId;
      
      await trackResource('vpc', vpcId, {
        cidr_block: args.cidr_block,
        name: args.tags?.Name,
        tags: args.tags
      }, planId);
      
      return response;
    }
  },
  
  create_subnet: {
    simulate: (args) => ({
      SubnetId: `subnet-simulated-${Date.now()}`,
      VpcId: args.vpc_id || 'vpc-simulated',
      CidrBlock: args.cidr_block,
      AvailabilityZone: args.availability_zone || 'ap-south-1a'
    }),
    execute: async (args, planId) => {
      let vpcId = args.vpc_id;
      
      // If vpc_name provided, look up VPC ID
      if (args.vpc_name && !vpcId) {
        const vpcs = await ec2Client.send(new DescribeVpcsCommand({
          Filters: [{ Name: 'tag:Name', Values: [args.vpc_name] }]
        }));
        if (vpcs.Vpcs && vpcs.Vpcs.length > 0) {
          vpcId = vpcs.Vpcs[0].VpcId;
        }
      }
      
      if (!vpcId) {
        throw new Error('VPC ID or VPC name is required');
      }
      
      const command = new CreateSubnetCommand({
        VpcId: vpcId,
        CidrBlock: args.cidr_block,
        AvailabilityZone: args.availability_zone,
        TagSpecifications: args.tags ? [{
          ResourceType: 'subnet',
          Tags: Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value }))
        }] : undefined
      });
      
      const response = await ec2Client.send(command);
      const subnetId = response.Subnet.SubnetId;
      
      await trackResource('subnet', subnetId, {
        vpc_id: vpcId,
        cidr_block: args.cidr_block,
        availability_zone: args.availability_zone,
        name: args.tags?.Name,
        tags: args.tags
      }, planId);
      
      return response;
    }
  },
  
  create_security_group: {
    simulate: (args) => ({
      GroupId: `sg-simulated-${Date.now()}`,
      GroupName: args.group_name
    }),
    execute: async (args, planId) => {
      const command = new CreateSecurityGroupCommand({
        GroupName: args.group_name,
        Description: args.description,
        VpcId: args.vpc_id,
        TagSpecifications: args.tags ? [{
          ResourceType: 'security-group',
          Tags: Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value }))
        }] : undefined
      });
      
      const response = await ec2Client.send(command);
      const groupId = response.GroupId;
      
      // Add ingress rules if specified
      if (args.ingress_rules && args.ingress_rules.length > 0) {
        for (const rule of args.ingress_rules) {
          const ingressCommand = new AuthorizeSecurityGroupIngressCommand({
            GroupId: groupId,
            IpPermissions: [{
              IpProtocol: rule.protocol,
              FromPort: rule.port || rule.from_port,
              ToPort: rule.port || rule.to_port,
              IpRanges: rule.cidr ? [{ CidrIp: rule.cidr }] : undefined,
              UserIdGroupPairs: rule.source_security_group ? 
                [{ GroupId: rule.source_security_group }] : undefined
            }]
          });
          
          await ec2Client.send(ingressCommand);
        }
      }
      
      await trackResource('security_group', groupId, {
        group_name: args.group_name,
        description: args.description,
        vpc_id: args.vpc_id,
        ingress_rules: args.ingress_rules,
        name: args.group_name,
        tags: args.tags
      }, planId);
      
      return response;
    }
  },
  
  create_ec2: {
    simulate: (args) => ({
      InstanceId: `i-simulated-${Date.now()}`,
      ImageId: args.ami,
      InstanceType: args.instance_type,
      State: { Name: 'running' }
    }),
    execute: async (args, planId) => {
      let securityGroupIds = args.security_group_ids || [];
      
      // If security_group_name provided, look up SG ID
      if (args.security_group_name && securityGroupIds.length === 0) {
        const sgs = await ec2Client.send(new DescribeSecurityGroupsCommand({
          Filters: [{ Name: 'group-name', Values: [args.security_group_name] }]
        }));
        if (sgs.SecurityGroups && sgs.SecurityGroups.length > 0) {
          securityGroupIds = [sgs.SecurityGroups[0].GroupId];
        }
      }
      
      const command = new RunInstancesCommand({
        ImageId: args.ami,
        InstanceType: args.instance_type,
        MinCount: 1,
        MaxCount: 1,
        KeyName: args.key_name,
        SubnetId: args.subnet_id,
        SecurityGroupIds: securityGroupIds.length > 0 ? securityGroupIds : undefined,
        UserData: args.user_data ? Buffer.from(args.user_data).toString('base64') : undefined,
        TagSpecifications: args.tags ? [{
          ResourceType: 'instance',
          Tags: Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value }))
        }] : undefined
      });
      
      const response = await ec2Client.send(command);
      const instanceId = response.Instances[0].InstanceId;
      
      await trackResource('ec2', instanceId, {
        ami: args.ami,
        instance_type: args.instance_type,
        subnet_id: args.subnet_id,
        security_groups: securityGroupIds,
        name: args.tags?.Name,
        tags: args.tags
      }, planId);
      
      return response;
    }
  },
  
  terminate_ec2: {
    simulate: (args) => ({
      TerminatingInstances: [{
        InstanceId: args.instance_id,
        CurrentState: { Name: 'shutting-down' },
        PreviousState: { Name: 'running' }
      }]
    }),
    execute: async (args, planId) => {
      const command = new TerminateInstancesCommand({
        InstanceIds: [args.instance_id]
      });
      
      const response = await ec2Client.send(command);
      
      // Update resource status
      await Resource.findOneAndUpdate(
        { resource_id: args.instance_id },
        { status: 'terminated' }
      );
      
      return response;
    }
  },
  
  create_rds: {
    simulate: (args) => ({
      DBInstanceIdentifier: args.db_instance_identifier,
      DBInstanceClass: args.db_instance_class,
      Engine: args.engine,
      DBInstanceStatus: 'creating'
    }),
    execute: async (args, planId) => {
      const command = new CreateDBInstanceCommand({
        DBInstanceIdentifier: args.db_instance_identifier,
        DBInstanceClass: args.db_instance_class,
        Engine: args.engine,
        MasterUsername: args.master_username,
        MasterUserPassword: args.master_password,
        AllocatedStorage: args.allocated_storage,
        VpcSecurityGroupIds: args.vpc_security_group_ids,
        DBSubnetGroupName: args.db_subnet_group_name,
        PubliclyAccessible: args.publicly_accessible,
        Tags: args.tags ? Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value })) : undefined
      });
      
      const response = await rdsClient.send(command);
      const dbInstanceId = response.DBInstance.DBInstanceIdentifier;
      
      await trackResource('rds', dbInstanceId, {
        db_instance_class: args.db_instance_class,
        engine: args.engine,
        allocated_storage: args.allocated_storage,
        name: args.db_instance_identifier,
        tags: args.tags
      }, planId);
      
      return response;
    }
  },
  
  delete_rds: {
    simulate: (args) => ({
      DBInstanceIdentifier: args.db_instance_identifier,
      DBInstanceStatus: 'deleting'
    }),
    execute: async (args, planId) => {
      const command = new DeleteDBInstanceCommand({
        DBInstanceIdentifier: args.db_instance_identifier,
        SkipFinalSnapshot: args.skip_final_snapshot !== false,
        FinalDBSnapshotIdentifier: args.final_snapshot_identifier
      });
      
      const response = await rdsClient.send(command);
      
      // Update resource status
      await Resource.findOneAndUpdate(
        { resource_id: args.db_instance_identifier },
        { status: 'terminated' }
      );
      
      return response;
    }
  },
  
  create_alb: {
    simulate: (args) => ({
      LoadBalancerArn: `arn:aws:elasticloadbalancing:ap-south-1:123456789:loadbalancer/app/${args.name}/simulated`,
      LoadBalancerName: args.name,
      DNSName: `${args.name}-simulated.ap-south-1.elb.amazonaws.com`
    }),
    execute: async (args, planId) => {
      const command = new CreateLoadBalancerCommand({
        Name: args.name,
        Subnets: args.subnets,
        SecurityGroups: args.security_groups,
        Scheme: args.scheme || 'internet-facing',
        Type: 'application',
        Tags: args.tags ? Object.entries(args.tags).map(([Key, Value]) => ({ Key, Value })) : undefined
      });
      
      const response = await elbClient.send(command);
      const elbArn = response.LoadBalancers[0].LoadBalancerArn;
      
      await trackResource('alb', elbArn, {
        name: args.name,
        subnets: args.subnets,
        scheme: args.scheme,
        dns_name: response.LoadBalancers[0].DNSName,
        tags: args.tags
      }, planId);
      
      return response;
    }
  }
};

export default { executeAction };