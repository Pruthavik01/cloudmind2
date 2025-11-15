import { useEffect, useRef } from 'react';
import { Terminal, CheckCircle, XCircle, Clock } from 'lucide-react';
import './LogsPanel.css';

function LogsPanel({ logs }) {
  const logsEndRef = useRef(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getLogIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle size={16} color="#10b981" />;
      case 'failed':
        return <XCircle size={16} color="#ef4444" />;
      case 'running':
        return <Clock size={16} color="#f59e0b" />;
      default:
        return <Terminal size={16} color="#6b7280" />;
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  return (
    <div className="logs-panel">
      <div className="logs-header">
        <h3>
          <Terminal size={18} style={{ display: 'inline', marginRight: '8px' }} />
          Execution Logs
        </h3>
        <span style={{ fontSize: '13px', opacity: 0.7 }}>
          {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>
      
      <div className="logs-content">
        {logs.length === 0 ? (
          <div className="empty-logs">
            <Terminal size={48} style={{ opacity: 0.3 }} />
            <p style={{ marginTop: '16px' }}>No logs yet. Waiting for execution to start...</p>
          </div>
        ) : (
          <>
            {logs.map((log, index) => (
              <div key={log._id || index} className={`log-entry ${log.status}`}>
                {getLogIcon(log.status)}
                <div style={{ flex: 1 }}>
                  <div className="log-message">
                    <span className="log-timestamp">
                      [{formatTimestamp(log.created_at)}]
                    </span>
                    {' '}
                    <strong>Step {log.step_index + 1}:</strong> {log.step_action}
                    {log.resource_id && (
                      <span style={{ color: '#60a5fa', marginLeft: '8px' }}>
                        → {log.resource_id}
                      </span>
                    )}
                  </div>
                  
                  {log.duration_ms && (
                    <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                      Duration: {log.duration_ms}ms
                    </div>
                  )}
                  
                  {log.error && (
                    <div className="log-error">
                      ✗ Error: {log.error.message}
                      {log.error.code && ` (${log.error.code})`}
                    </div>
                  )}
                  
                  {log.dry_run && (
                    <div style={{ fontSize: '12px', color: '#fbbf24', marginTop: '4px' }}>
                      [DRY RUN - Simulated]
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={logsEndRef} />
          </>
        )}
      </div>
    </div>
  );
}

export default LogsPanel;