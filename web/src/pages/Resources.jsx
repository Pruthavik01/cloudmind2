import { useState, useEffect } from 'react';
import { Database, RefreshCw } from 'lucide-react';
import { resourcesAPI } from '../services/api';
import ResourceTable from '../components/ResourceTable';
import './Resources.css';

function Resources() {
  const [resources, setResources] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [resourcesRes, statsRes] = await Promise.all([
        resourcesAPI.list(),
        resourcesAPI.getStats()
      ]);
      
      setResources(resourcesRes.data.resources);
      setStats(statsRes.data);
    } catch (err) {
      console.error('Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredResources = filter === 'all' 
    ? resources 
    : resources.filter(r => r.resource_type === filter);

  const resourceTypes = [...new Set(resources.map(r => r.resource_type))];

  return (
    <div className="container">
      <div className="resources-page">
        <div className="resources-header">
          <div>
            <h1>
              <Database size={32} />
              Infrastructure Resources
            </h1>
            <p>View and manage all tracked AWS resources</p>
          </div>
          <button className="btn btn-secondary" onClick={loadData} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spinning' : ''} />
            Refresh
          </button>
        </div>

        {/* Statistics */}
        {stats && (
          <div className="stats-grid">
            <div className="stat-card card">
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total Resources</div>
            </div>
            <div className="stat-card card">
              <div className="stat-value success">{stats.active}</div>
              <div className="stat-label">Active</div>
            </div>
            {stats.by_type?.map(type => (
              <div key={type._id} className="stat-card card">
                <div className="stat-value">{type.count}</div>
                <div className="stat-label">{type._id}</div>
                <div className="stat-detail">
                  {type.active} active, {type.terminated} terminated
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="resources-filters card">
          <div className="filter-label">Filter by type:</div>
          <div className="filter-buttons">
            <button 
              className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({resources.length})
            </button>
            {resourceTypes.map(type => {
              const count = resources.filter(r => r.resource_type === type).length;
              return (
                <button 
                  key={type}
                  className={`filter-btn ${filter === type ? 'active' : ''}`}
                  onClick={() => setFilter(type)}
                >
                  {type} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Resources Table */}
        {loading ? (
          <div className="loading-container">
            <div className="loading"></div>
            <p>Loading resources...</p>
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="empty-state card">
            <Database size={48} color="#d1d5db" />
            <h3>No resources found</h3>
            <p>Create infrastructure plans to see resources here</p>
          </div>
        ) : (
          <ResourceTable resources={filteredResources} />
        )}
      </div>
    </div>
  );
}

export default Resources;