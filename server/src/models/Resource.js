// server/src/models/Resource.js
import mongoose from 'mongoose';

const ResourceSchema = new mongoose.Schema({
  resource_type: { type: String, required: true }, // ec2, vpc, subnet, security_group, rds, alb
  resource_id: { type: String, required: true, index: true },
  resource_name: { type: String },
  metadata: { type: Object },
  status: { type: String, default: 'active' }, // active | terminated
  plan_origin: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
  created_at: { type: Date, default: Date.now },
  last_seen_at: { type: Date, default: Date.now }
});

ResourceSchema.index({ resource_type: 1, resource_id: 1 }, { unique: true });

export default mongoose.model('Resource', ResourceSchema);
