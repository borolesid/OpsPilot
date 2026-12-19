import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { IncidentStatusBadge, SeverityBadge, StatusBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';
import StatCard from '../components/common/StatCard';

export default function ServiceDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [service, setService] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function loadDetails() {
    setError('');
    try {
      const [svcRes, checksRes] = await Promise.all([
        api.get(`/services/${id}`),
        api.get(`/services/${id}/checks?limit=30`),
      ]);
      setService(svcRes.data.service);
      setIncidents(svcRes.data.recentIncidents || []);
      setChecks(checksRes.data.checks || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load service details.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [id]);

  async function handleCheckNow() {
    setChecking(true);
    try {
      await api.post(`/services/${id}/check-now`);
      await loadDetails();
    } catch (err) {
      setError(getApiError(err, 'Manual health check failed.'));
    } finally {
      setChecking(false);
    }
  }

  if (loading) return <LoadingState message="Loading service metrics..." />;
  if (!service) return <ErrorBanner message={error || 'Service not found.'} />;

  const chartData = [...checks]
    .reverse()
    .map((c) => ({
      time: new Date(c.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      latency: c.responseTimeMs,
    }));

  return (
    <div>
      <div className="toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/services" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} /> Back
          </Link>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 19 }}>{service.name}</h2>
              <StatusBadge status={service.status} />
            </div>
            <div className="mono subtle">{service.url}</div>
          </div>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={checking}
            onClick={handleCheckNow}
          >
            <RefreshCw size={14} /> {checking ? 'Checking...' : 'Check Now'}
          </button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadDetails} />

      <div className="stats-grid">
        <StatCard
          label="Availability"
          value={service.uptimePercent !== null ? `${service.uptimePercent}%` : '—'}
          sub={`${service.totalChecks} checks logged`}
          accentColor="#10b981"
        />
        <StatCard
          label="Avg Response Time"
          value={service.avgResponseTimeMs !== null ? `${service.avgResponseTimeMs} ms` : '—'}
          sub={`Degraded > ${service.degradedThresholdMs} ms`}
        />
        <StatCard
          label="Last Response"
          value={service.lastResponseTimeMs !== null ? `${service.lastResponseTimeMs} ms` : '—'}
          sub={service.lastHttpStatus ? `HTTP ${service.lastHttpStatus}` : 'No HTTP status yet'}
        />
        <StatCard
          label="Consecutive Failures"
          value={`${service.consecutiveFailures} / ${service.failureThreshold}`}
          sub={`Criticality: ${service.criticality}`}
          accentColor={service.consecutiveFailures > 0 ? '#ef4444' : undefined}
        />
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 className="card-title">Response Time History (ms)</h3>
        </div>
        {chartData.length === 0 ? (
          <EmptyState
            title="No health checks recorded yet"
            description="Run a manual check or wait for the scheduled monitor tick."
          />
        ) : (
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                <XAxis dataKey="time" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: '#161f31',
                    border: '1px solid #2d3c56',
                    borderRadius: 8,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="latency"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card" style={{ padding: 0 }}>
          <div className="card-header" style={{ padding: '18px 20px 0' }}>
            <h3 className="card-title">Recent Health Checks</h3>
          </div>
          <div className="table-wrap" style={{ padding: 12 }}>
            <table className="table" style={{ minWidth: 420 }}>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Status</th>
                  <th>HTTP</th>
                  <th>Latency</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {checks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 24 }}>
                      No check history yet.
                    </td>
                  </tr>
                ) : (
                  checks.slice(0, 15).map((c) => (
                    <tr key={c._id}>
                      <td className="subtle mono">
                        {new Date(c.checkedAt).toLocaleTimeString()}
                      </td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="mono">{c.httpStatus ?? '—'}</td>
                      <td className="mono">{c.responseTimeMs} ms</td>
                      <td className="subtle">{c.errorMessage || 'OK'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Incidents for this Service</h3>
          </div>
          {incidents.length === 0 ? (
            <EmptyState
              title="No incidents"
              description="This service has not triggered any automated incidents."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {incidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  style={{
                    padding: 12,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      <span className="mono" style={{ color: '#60a5fa', marginRight: 6 }}>
                        {inc.incidentCode}
                      </span>
                      {inc.title}
                    </div>
                    <div className="subtle">
                      {new Date(inc.createdAt).toLocaleString()} · {inc.occurrenceCount} failures
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    <SeverityBadge severity={inc.severity} />
                    <IncidentStatusBadge status={inc.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
