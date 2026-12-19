import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { IncidentStatusBadge, SeverityBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';

export default function IncidentsPage() {
  const { isAdmin } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [sort, setSort] = useState('newest');

  async function loadIncidents() {
    setError('');
    try {
      const params = { sort };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (severity) params.severity = severity;
      const { data } = await api.get('/incidents', { params });
      setIncidents(data.incidents || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load incidents.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncidents();
  }, [status, severity, sort]);

  return (
    <div>
      <div className="toolbar">
        <div className="filters-row">
          <input
            className="input"
            placeholder="Search ID, title, error..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadIncidents()}
            style={{ width: 220 }}
          />
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>
          <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="occurrences">Most Failures</option>
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadIncidents}>
            <RefreshCw size={14} /> Apply
          </button>
        </div>
        <span className="subtle">
          {isAdmin ? 'Viewing all incidents' : 'Viewing incidents assigned to you'}
        </span>
      </div>

      <ErrorBanner message={error} onRetry={loadIncidents} />

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <LoadingState message="Loading incidents..." />
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No incidents found"
            description={
              isAdmin
                ? 'No automated incidents match your current filters.'
                : 'No incidents are currently assigned to you.'
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Incident</th>
                  <th>Service</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Assignee</th>
                  <th>Failures</th>
                  <th>Detected</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((inc) => (
                  <tr key={inc._id}>
                    <td>
                      <Link
                        to={`/incidents/${inc._id}`}
                        style={{ fontWeight: 600, color: '#60a5fa' }}
                      >
                        <span className="mono" style={{ marginRight: 6 }}>
                          {inc.incidentCode}
                        </span>
                        {inc.title}
                      </Link>
                      <div className="subtle" style={{ maxWidth: 320 }}>
                        {inc.errorMessage}
                      </div>
                      {inc.serviceRecovered && inc.status !== 'Resolved' && inc.status !== 'Closed' && (
                        <span className="badge badge-online" style={{ marginTop: 4 }}>
                          Service Recovered
                        </span>
                      )}
                    </td>
                    <td>{inc.service?.name || 'Deleted Service'}</td>
                    <td>
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td>
                      <IncidentStatusBadge status={inc.status} />
                    </td>
                    <td className="subtle">{inc.assignedTo?.name || 'Unassigned'}</td>
                    <td className="mono">{inc.occurrenceCount}</td>
                    <td className="subtle mono">
                      {new Date(inc.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
