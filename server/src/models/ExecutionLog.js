import mongoose from 'mongoose';

const executionLogSchema = new mongoose.Schema({
  plan_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan',
    required: true,
    index: true
  },
  step_index: {
    type: Number,
    required: true
  },
  step_action: {
    type: String,
    required: true
  },
  args: {
    type: Object,
    required: true
  },
  status: {
    type: String,
    enum: ['running', 'success', 'failed'],
    default: 'running',
    index: true
  },
  aws_response: {
    type: Object
  },
  error: {
    message: String,
    code: String,
    stack: String
  },
  resource_id: {
    type: String,
    index: true
  },
  duration_ms: {
    type: Number
  },
  dry_run: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Indexes for efficient querying
executionLogSchema.index({ plan_id: 1, step_index: 1 });
executionLogSchema.index({ status: 1, created_at: -1 });
executionLogSchema.index({ resource_id: 1 });

// Virtual for execution summary
executionLogSchema.virtual('success').get(function() {
  return this.status === 'success';
});

export default mongoose.model('ExecutionLog', executionLogSchema);