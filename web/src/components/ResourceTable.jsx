import { ExternalLink, Info } from 'lucide-react';
import './ResourceTable.css';

function ResourceTable({ resources }) {
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getResourceTypeClass = (type) => {
    return `resource-type-badge ${type.replace('_', '-')}`;
  };

  const getMetadataDisplay = (metadata, type) => {
    switch (type) {
      case 'ec2':
        return metadata.instance_type || '-';
      case 'vpc':
        return metadata.cidr_block || '-';
      case 'subnet':
        return metadata.cidr_block || '-';
      case 'rds':
        return `${metadata.engine || 'Unknown'} ${metadata.db_instance_class || ''}`;
      case 'security_group':
        return `${metadata.ingress_rules?.length || 0} rules`;
      case 'alb':
        return metadata.scheme || 'internet-facing';
      default:
        return '-';
    }
  };

  return (
    <div className="resource-table-container card">
      <table className="resource-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Name</th>
            <th>Resource ID</th>
            <th>Status</th>
            <th>Details</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {resources.map((resource) => (
            <tr key={resource._id}>
              <td>
                <span className={getResourceTypeClass(resource.resource_type)}>
                  {resource.resource_type}
                </span>
              </td>
              <td>
                <div style={{ fontWeight: 600 }}>{resource.resource_name}</div>
                {resource.metadata?.tags?.Environment && (
                  <div className="resource-tags">
                    <span className="resource-tag">
                      {resource.metadata.tags.Environment}
                    </span>
                  </div>
                )}
              </td>
              <td>
                <div className="resource-id-cell">{resource.resource_id}</div>
              </td>
              <td>
                <span className={`badge badge-${
                  resource.status === 'active' ? 'success' :
                  resource.status === 'terminated' ? 'gray' :
                  'warning'
                }`}>
                  {resource.status}
                </span>
              </td>
              <td>
                <div className="resource-metadata">
                  {getMetadataDisplay(resource.metadata, resource.resource_type)}
                </div>
              </td>
              <td>
                <div style={{ fontSize: '13px', color: 'var(--color-gray-600)' }}>
                  {formatDate(resource.created_at)}
                </div>
              </td>
              <td>
                <div className="resource-actions">
                  <button
                    className="resource-action-btn"
                    title="View Details"
                    onClick={() => {
                      alert(JSON.stringify(resource, null, 2));
                    }}
                  >
                    <Info size={14} />
                  </button>
                  {resource.metadata?.console_url && (
                    <a
                      href={resource.metadata.console_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="resource-action-btn"
                      title="View in AWS Console"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ResourceTable;