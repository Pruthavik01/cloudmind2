// server/src/models/ExecutionLog.js
import mongoose from 'mongoose';

const ExecutionLogSchema = new mongoose.Schema({
  plan_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
  step_index: { type: Number, required: true },
  step_action: { type: String, required: true },
  args: { type: Object },
  status: { type: String, enum: ['pending','running','success','failed'], default: 'pending' },
  aws_response: { type: Object },
  resource_id: { type: String },
  error: { type: Object },
  duration_ms: { type: Number },
  dry_run: { type: Boolean, default: true },
  created_at: { type: Date, default: Date.now }
});

ExecutionLogSchema.index({ plan_id: 1, step_index: 1 });

export default mongoose.model('ExecutionLog', ExecutionLogSchema);
