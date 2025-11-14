import mongoose from 'mongoose';

const planSchema = new mongoose.Schema({
  plan_name: {
    type: String,
    required: true,
    trim: true
  },
  prompt: {
    type: String,
    required: true
  },
  model: {
    type: String,
    default: 'gemini-pro'
  },
  plan_json: {
    type: Object,
    required: true
  },
  validation: {
    ok: { type: Boolean, default: false },
    errors: [{ type: String }],
    warnings: [{ type: String }]
  },
  cost_estimate_usd: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['generated', 'pending_approval', 'queued', 'executing', 'completed', 'failed', 'cancelled'],
    default: 'generated'
  },
  created_by: {
    type: String,
    default: 'admin'
  },
  approved_by: {
    type: String
  },
  approved_at: {
    type: Date
  },
  execution_started_at: {
    type: Date
  },
  execution_completed_at: {
    type: Date
  },
  error_message: {
    type: String
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes
planSchema.index({ status: 1, created_at: -1 });
planSchema.index({ created_by: 1 });

export default mongoose.model('Plan', planSchema);