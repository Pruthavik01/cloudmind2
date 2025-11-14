import { Calendar, DollarSign, Layers } from 'lucide-react';
import './PlanCard.css';

const STATUS_CONFIG = {
  generated: { label: 'Generated', className: 'badge-info' },
  pending_approval: { label: 'Pending Approval', className: 'badge-warning' },
  queued: { label: 'Queued', className: 'badge-info' },
  executing: { label: 'Executing', className: 'badge-warning' },
  completed: { label: 'Completed', className: 'badge-success' },
  failed: { label: 'Failed', className: 'badge-error' },
  cancelled: { label: 'Cancelled', className: 'badge-gray' }
};

function PlanCard({ plan, onClick }) {
  const statusConfig = STATUS_CONFIG[plan.status] || STATUS_CONFIG.generated;
  const stepCount = plan.plan_json?.steps?.length || 0;

  return (
    <div className="plan-card card" onClick={onClick}>
      <div className="plan-card-header">
        <h3>{plan.plan_name}</h3>
        <span className={`badge ${statusConfig.className}`}>
          {statusConfig.label}
        </span>
      </div>
      
      <p className="plan-prompt">{plan.prompt}</p>
      
      <div className="plan-meta">
        <div className="meta-item">
          <Layers size={14} />
          <span>{stepCount} steps</span>
        </div>
        <div className="meta-item">
          <DollarSign size={14} />
          <span>${plan.cost_estimate_usd?.toFixed(2) || '0.00'}</span>
        </div>
        <div className="meta-item">
          <Calendar size={14} />
          <span>{new Date(plan.created_at).toLocaleDateString()}</span>
        </div>
      </div>
      
      {!plan.validation?.ok && plan.validation?.errors?.length > 0 && (
        <div className="plan-validation-warning">
          ⚠️ {plan.validation.errors.length} validation issue(s)
        </div>
      )}
    </div>
  );
}

export default PlanCard;