import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema({
  resource_type: {
    type: String,
    required: true,
    enum: ['vpc', 'subnet', 'security_group', 'ec2', 'rds', 'alb', 's3', 'lambda'],
    index: true
  },
  resource_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  resource_name: {
    type: String,
    required: true
  },
  metadata: {
    type: Object,
    default: {}
  },
  plan_origin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan',
    index: true
  },
  status: {
    type: String,
    enum: ['active', 'terminated', 'failed', 'unknown'],
    default: 'active',
    index: true
  },
  region: {
    type: String,
    default: 'ap-south-1'
  },
  tags: {
    type: Map,
    of: String
  },
  last_synced_at: {
    type: Date
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Compound indexes for efficient queries
resourceSchema.index({ resource_type: 1, status: 1 });
resourceSchema.index({ plan_origin: 1, status: 1 });
resourceSchema.index({ created_at: -1 });

// Methods
resourceSchema.methods.markTerminated = async function() {
  this.status = 'terminated';
  return this.save();
};

// Statics
resourceSchema.statics.findActive = function(type) {
  const query = { status: 'active' };
  if (type) query.resource_type = type;
  return this.find(query).sort('-created_at');
};

resourceSchema.statics.getStats = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$resource_type',
        count: { $sum: 1 },
        active: {
          $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
        },
        terminated: {
          $sum: { $cond: [{ $eq: ['$status', 'terminated'] }, 1, 0] }
        }
      }
    },
    { $sort: { count: -1 } }
  ]);

  const total = await this.countDocuments();
  const active = await this.countDocuments({ status: 'active' });

  return {
    total,
    active,
    by_type: stats
  };
};

export default mongoose.model('Resource', resourceSchema);