import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, AlertTriangle, Play, ArrowLeft } from 'lucide-react';
import { plansAPI } from '../services/api';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { tomorrow } from 'react-syntax-highlighter/dist/esm/styles/prism';
import './PlanReview.css';

function PlanReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  useEffect(() => {
    loadPlan();
  }, [id]);

  const loadPlan = async () => {
    try {
      setLoading(true);
      const response = await plansAPI.get(id);
      setPlan(response.data);
    } catch (err) {
      setError('Failed to load plan');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    try {
      setApproving(true);
      await plansAPI.approve(id);
      
      // Navigate to execution logs
      navigate(`/executions/${id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to approve plan');
    } finally {
      setApproving(false);
      setShowConfirmModal(false);
    }
  };

  const hasDestructiveActions = () => {
    return plan?.plan_json?.steps?.some(step => 
      ['terminate_ec2', 'delete_rds'].includes(step.action)
    );
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading-container">
          <div className="loading"></div>
          <p>Loading plan...</p>
        </div>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || 'Plan not found'}</div>
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="plan-review">
        <div className="review-header">
          <button className="btn btn-secondary" onClick={() => navigate('/')}>
            <ArrowLeft size={16} />
            Back to Dashboard
          </button>
          
          <div className="review-actions">
            {plan.status === 'generated' && (
              <button 
                className="btn btn-primary"
                onClick={() => {
                  if (hasDestructiveActions() || !plan.validation.ok) {
                    setShowConfirmModal(true);
                  } else {
                    handleApprove();
                  }
                }}
                disabled={approving}
              >
                {approving ? (
                  <>
                    <div className="loading" />
                    Approving...
                  </>
                ) : (
                  <>
                    <Play size={16} />
                    Approve & Execute
                  </>
                )}
              </button>
            )}
            
            {plan.status === 'executing' && (
              <button 
                className="btn btn-secondary"
                onClick={() => navigate(`/executions/${id}`)}
              >
                View Execution
              </button>
            )}
          </div>
        </div>

        <div className="plan-info card">
          <h1>{plan.plan_name}</h1>
          <p className="plan-prompt-text">{plan.prompt}</p>
          
          <div className="info-grid">
            <div className="info-item">
              <span className="info-label">Status:</span>
              <span className={`badge ${getStatusClass(plan.status)}`}>
                {plan.status}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">Steps:</span>
              <span>{plan.plan_json.steps.length}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Estimated Cost:</span>
              <span>${plan.cost_estimate_usd?.toFixed(2) || '0.00'}/month</span>
            </div>
            <div className="info-item">
              <span className="info-label">Created:</span>
              <span>{new Date(plan.created_at).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Validation Results */}
        {plan.validation && (
          <div className={`validation-card card ${plan.validation.ok ? 'validation-success' : 'validation-error'}`}>
            <div className="validation-header">
              {plan.validation.ok ? (
                <>
                  <CheckCircle size={20} />
                  <h3>Validation Passed</h3>
                </>
              ) : (
                <>
                  <XCircle size={20} />
                  <h3>Validation Issues</h3>
                </>
              )}
            </div>
            
            {plan.validation.errors?.length > 0 && (
              <div className="validation-messages">
                <h4>Errors:</h4>
                <ul>
                  {plan.validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {plan.validation.warnings?.length > 0 && (
              <div className="validation-messages warnings">
                <h4>Warnings:</h4>
                <ul>
                  {plan.validation.warnings.map((warn, i) => (
                    <li key={i}>{warn}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Plan Steps */}
        <div className="steps-card card">
          <h3>Execution Plan</h3>
          <div className="steps-list">
            {plan.plan_json.steps.map((step, index) => (
              <div key={index} className="step-item">
                <div className="step-number">{index + 1}</div>
                <div className="step-content">
                  <div className="step-header">
                    <span className="step-action">{step.action}</span>
                    {['terminate_ec2', 'delete_rds'].includes(step.action) && (
                      <span className="badge badge-error">Destructive</span>
                    )}
                  </div>
                  <SyntaxHighlighter 
                    language="json" 
                    style={tomorrow}
                    customStyle={{ margin: '8px 0 0 0', fontSize: '12px' }}
                  >
                    {JSON.stringify(step.args, null, 2)}
                  </SyntaxHighlighter>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Raw JSON */}
        <details className="raw-json-details">
          <summary>View Raw JSON</summary>
          <SyntaxHighlighter language="json" style={tomorrow}>
            {JSON.stringify(plan.plan_json, null, 2)}
          </SyntaxHighlighter>
        </details>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="modal-overlay" onClick={() => setShowConfirmModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <AlertTriangle size={24} color="#f59e0b" />
              <h3>Confirm Plan Execution</h3>
            </div>
            <div className="modal-body">
              {hasDestructiveActions() && (
                <p className="warning-text">
                  ⚠️ This plan contains destructive actions that will delete resources.
                </p>
              )}
              {!plan.validation.ok && (
                <p className="warning-text">
                  ⚠️ This plan has validation errors. Execution may fail.
                </p>
              )}
              <p>Are you sure you want to proceed?</p>
              <p className="note-text">
                Note: DRY_RUN mode is {process.env.DRY_RUN === 'true' ? 'ENABLED' : 'DISABLED'}
              </p>
            </div>
            <div className="modal-actions">
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowConfirmModal(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-danger"
                onClick={handleApprove}
                disabled={approving}
              >
                {approving ? 'Approving...' : 'Yes, Execute Plan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getStatusClass(status) {
  const statusMap = {
    generated: 'badge-info',
    executing: 'badge-warning',
    completed: 'badge-success',
    failed: 'badge-error',
    cancelled: 'badge-gray'
  };
  return statusMap[status] || 'badge-info';
}

export default PlanReview;