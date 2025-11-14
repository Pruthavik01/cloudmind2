import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';
import { io } from 'socket.io-client';
import { executionsAPI, plansAPI } from '../services/api';
import LogsPanel from '../components/LogsPanel';
import './ExecutionLogs.css';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function ExecutionLogs() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
    setupSocket();

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [planRes, logsRes, summaryRes] = await Promise.all([
        plansAPI.get(id),
        executionsAPI.getLogs(id),
        executionsAPI.getSummary(id).catch(() => ({ data: null }))
      ]);
      
      setPlan(planRes.data);
      setLogs(logsRes.data.logs || []);
      setSummary(summaryRes.data);
    } catch (err) {
      console.error('Failed to load execution data:', err);
    } finally {
      setLoading(false);
    }
  };

  const setupSocket = () => {
    const newSocket = io(SOCKET_URL);
    
    newSocket.on('connect', () => {
      console.log('Socket connected');
      newSocket.emit('subscribe:execution', id);
    });

    newSocket.on('execution:log', (log) => {
      setLogs(prev => {
        const existing = prev.find(l => l._id === log._id);
        if (existing) {
          return prev.map(l => l._id === log._id ? log : l);
        }
        return [...prev, log];
      });
    });

    newSocket.on('execution:status', (status) => {
      console.log('Status update:', status);
      if (plan) {
        setPlan(prev => ({ ...prev, status: status.status }));
      }
    });

    setSocket(newSocket);
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading-container">
          <div className="loading"></div>
          <p>Loading execution logs...</p>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="container">
        <div className="alert alert-error">Plan not found</div>
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  const progress = summary ? Math.round((summary.completed / summary.total_steps) * 100) : 0;

  return (
    <div className="container">
      <div className="execution-logs">
        <div className="logs-header">
          <button className="btn btn-secondary" onClick={() => navigate(`/plans/${id}`)}>
            <ArrowLeft size={16} />
            Back to Plan
          </button>
          
          <h1>Execution: {plan.plan_name}</h1>
        </div>

        {/* Execution Status */}
        <div className="execution-status card">
          <div className="status-main">
            <ExecutionStatusIcon status={plan.status} />
            <div>
              <h2>{getStatusText(plan.status)}</h2>
              <p className="status-subtitle">
                {summary && `${summary.completed} of ${summary.total_steps} steps completed`}
              </p>
            </div>
          </div>

          {plan.status === 'executing' && (
            <div className="progress-bar-container">
              <div className="progress-bar" style={{ width: `${progress}%` }}></div>
            </div>
          )}

          {summary && (
            <div className="status-grid">
              <div className="status-metric">
                <CheckCircle size={16} color="#10b981" />
                <div>
                  <div className="metric-value">{summary.completed}</div>
                  <div className="metric-label">Completed</div>
                </div>
              </div>
              <div className="status-metric">
                <XCircle size={16} color="#ef4444" />
                <div>
                  <div className="metric-value">{summary.failed}</div>
                  <div className="metric-label">Failed</div>
                </div>
              </div>
              <div className="status-metric">
                <Clock size={16} color="#6b7280" />
                <div>
                  <div className="metric-value">
                    {(summary.total_duration_ms / 1000).toFixed(1)}s
                  </div>
                  <div className="metric-label">Duration</div>
                </div>
              </div>
            </div>
          )}

          {plan.error_message && (
            <div className="error-message">
              <AlertCircle size={16} />
              <span>{plan.error_message}</span>
            </div>
          )}
        </div>

        {/* Logs Panel */}
        <LogsPanel logs={logs} />

        {/* Resources Created */}
        {summary?.resources_created?.length > 0 && (
          <div className="resources-created card">
            <h3>Resources Created</h3>
            <div className="resource-tags">
              {summary.resources_created.map((resourceId, i) => (
                <span key={i} className="resource-tag">{resourceId}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ExecutionStatusIcon({ status }) {
  const iconProps = { size: 32 };
  
  switch (status) {
    case 'completed':
      return <CheckCircle {...iconProps} color="#10b981" />;
    case 'failed':
      return <XCircle {...iconProps} color="#ef4444" />;
    case 'executing':
    case 'queued':
      return <Clock {...iconProps} color="#f59e0b" />;
    default:
      return <AlertCircle {...iconProps} color="#6b7280" />;
  }
}

function getStatusText(status) {
  const statusMap = {
    queued: 'Queued for Execution',
    executing: 'Execution in Progress',
    completed: 'Execution Completed',
    failed: 'Execution Failed',
    cancelled: 'Execution Cancelled'
  };
  return statusMap[status] || status;
}

export default ExecutionLogs;