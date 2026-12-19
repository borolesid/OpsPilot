import React from 'react';

export function StatusBadge({ status = 'Unknown' }) {
  const map = {
    Online: 'badge-online',
    Degraded: 'badge-degraded',
    Offline: 'badge-offline',
    Unknown: 'badge-unknown',
  };
  return (
    <span className={`badge ${map[status] || 'badge-unknown'}`}>
      <span className="badge-dot" />
      {status}
    </span>
  );
}

export function SeverityBadge({ severity = 'Medium' }) {
  const map = {
    Critical: 'badge-offline',
    High: 'badge-high',
    Medium: 'badge-degraded',
    Low: 'badge-info',
    Info: 'badge-info',
  };
  return <span className={`badge ${map[severity] || 'badge-info'}`}>{severity}</span>;
}

export function IncidentStatusBadge({ status = 'Open' }) {
  const map = {
    Open: 'badge-offline',
    'In Progress': 'badge-degraded',
    Resolved: 'badge-online',
    Closed: 'badge-unknown',
  };
  return <span className={`badge ${map[status] || 'badge-unknown'}`}>{status}</span>;
}
