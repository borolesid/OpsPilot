import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  RefreshCw,
  Server,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/common/StatCard';
import { IncidentStatusBadge, SeverityBadge, StatusBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState(null);
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [demoStatus, setDemoStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [demoBusy, setDemoBusy] = useState(false);

  async function loadDashboard() {
    setError('');
    try {
      const [ovRes, trRes, svcRes, incRes] = await Promise.all([
        api.get('/analytics/overview?range=7d'),
        api.get('/analytics/trends?range=7d'),
        api.get('/services'),
        api.get('/incidents'),
      ]);
      setOverview(ovRes.data);
      setTrends(trRes.data);
      setServices(svcRes.data.services || []);
      setIncidents(incRes.data.incidents || []);

      // Check if dev-only demo target endpoint is active
      try {
        const demoRes = await api.get('/demo-target/status');
        setDemoStatus(demoRes.data);
      } catch {
        setDemoStatus(null);
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 30000);
    return () => clearInterval(timer);
  }, []);

  async function switchDemoMode(mode) {
    setDemoBusy(true);
    try {
      const { data } = await api.post('/demo-target/mode', { mode });
      setDemoStatus((prev) => ({ ...prev, mode: data.mode, updatedAt: data.updatedAt }));
    } catch (err) {
      setError(getApiError(err, 'Could not switch demo target mode.'));
    } finally {
      setDemoBusy(false);
    }
  }

  if (loading) return <LoadingState message="Loading live system health..." />;

  const activeIncidentsList = incidents
    .filter((i) => i.status === 'Open' || i.status === 'In Progress')
    .slice(0, 5);

  return (
    <div>
      <div className="toolbar">
        <div>
          <p className="muted" style={{ margin: 0 }}>
            Real-time overview computed from MongoDB health checks and incident records (last 7 days).
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadDashboard} />

      {/* Clearly labeled development-only demo target control */}
      {isAdmin && demoStatus?.demoOnly && (
        <div className="demo-box">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
                <FlaskConical size={16} style={{ color: '#fbbf24' }} />
                <span>DEV / DEMO TARGET SIMULATOR</span>
                <span className="badge badge-degraded">Mode: {demoStatus.mode.toUpperCase()}</span>
              </div>
              <div className="subtle" style={{ marginTop: 4 }}>
                Register <span className="mono">{demoStatus.targetUrl}</span> in Services to test
                live Online → Offline → Auto-Incident → Recovery. (Disabled in production.)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-success btn-sm"
                disabled={demoBusy || demoStatus.mode === 'online'}
                onClick={() => switchDemoMode('online')}
              >
                Set Online (200)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={demoBusy || demoStatus.mode === 'degraded'}
                onClick={() => switchDemoMode('degraded')}
              >
                Set Slow (1.8s)
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={demoBusy || demoStatus.mode === 'offline'}
                onClick={() => switchDemoMode('offline')}
              >
                Set Offline (503)
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <StatCard
          label="Monitored Services"
          value={overview?.totalServices ?? 0}
          sub={`${overview?.onlineServices ?? 0} online · ${overview?.degradedServices ?? 0} degraded · ${overview?.offlineServices ?? 0} offline`}
          icon={Server}
        />
        <StatCard
          label="Availability (7d)"
          value={
            overview?.availabilityPercent !== null && overview?.availabilityPercent !== undefined
              ? `${overview.availabilityPercent}%`
              : '—'
          }
          sub={`${overview?.totalChecks ?? 0} real health checks`}
          icon={CheckCircle2}
          accentColor="#10b981"
        />
        <StatCard
          label="Active Incidents"
          value={overview?.activeIncidents ?? 0}
          sub={`${overview?.criticalActiveIncidents ?? 0} critical · ${overview?.resolvedIncidents ?? 0} resolved`}
          icon={AlertTriangle}
          accentColor={overview?.activeIncidents > 0 ? '#ef4444' : '#3b82f6'}
        />
        <StatCard
          label="Avg Response Time"
          value={
            overview?.avgResponseTimeMs !== null && overview?.avgResponseTimeMs !== undefined
              ? `${overview.avgResponseTimeMs} ms`
              : '—'
          }
          sub={
            overview?.avgResolutionTimeMinutes !== null &&
            overview?.avgResolutionTimeMinutes !== undefined
              ? `MTTR: ${overview.avgResolutionTimeMinutes} min`
              : 'MTTR: no resolved incidents yet'
          }
          icon={Clock}
        />
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Incident Trend (Last 7 Days)</h3>
            <Link to="/analytics" className="subtle" style={{ color: '#60a5fa' }}>
              Full analytics →
            </Link>
          </div>
          {!trends?.dailyIncidents?.length ? (
            <EmptyState
              icon={Activity}
              title="No incidents recorded yet"
              description="As soon as a monitored service repeatedly fails, incident trends will appear here."
            />
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={trends.dailyIncidents}>
                  <defs>
                    <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#161f31',
                      border: '1px solid #2d3c56',
                      borderRadius: 8,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="incidents"
                    stroke="#ef4444"
                    fill="url(#incGrad)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Active Incidents</h3>
            <Link to="/incidents" className="subtle" style={{ color: '#60a5fa' }}>
              View all →
            </Link>
          </div>
          {activeIncidentsList.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="All clear"
              description={
                isAdmin
                  ? 'No active incidents are currently open.'
                  : 'No active incidents are currently assigned to you.'
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {activeIncidentsList.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 12px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      <span className="mono" style={{ color: '#60a5fa', marginRight: 6 }}>
                        {inc.incidentCode}
                      </span>
                      {inc.title}
                    </div>
                    <div className="subtle">
                      {inc.service?.name || 'Service'} · {inc.occurrenceCount} failed checks
                      {inc.serviceRecovered && ' · Service recovered'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <SeverityBadge severity={inc.severity} />
                    <IncidentStatusBadge status={inc.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Service Health Status</h3>
          <Link to="/services" className="subtle" style={{ color: '#60a5fa' }}>
            Manage services →
          </Link>
        </div>
        {services.length === 0 ? (
          <EmptyState
            icon={Server}
            title="No services registered yet"
            description={
              isAdmin
                ? 'Add a website or API endpoint on the Services page to start live monitoring.'
                : 'An administrator has not registered any monitored services yet.'
            }
            action={
              isAdmin && (
                <Link to="/services" className="btn btn-primary btn-sm">
                  Register First Service
                </Link>
              )
            }
          />
        ) : (
          <div className="grid-3">
            {services.slice(0, 6).map((svc) => (
              <Link
                key={svc._id}
                to={`/services/${svc._id}`}
                style={{
                  padding: 14,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: 9,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 14 }}>{svc.name}</strong>
                  <StatusBadge status={svc.status} />
                </div>
                <div
                  className="mono subtle"
                  style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {svc.url}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span className="muted">
                    Uptime:{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {svc.uptimePercent !== null ? `${svc.uptimePercent}%` : '—'}
                    </strong>
                  </span>
                  <span className="mono muted">
                    {svc.lastResponseTimeMs !== null ? `${svc.lastResponseTimeMs} ms` : 'Pending'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
