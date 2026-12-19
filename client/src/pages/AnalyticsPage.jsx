import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiError } from '../services/api';
import StatCard from '../components/common/StatCard';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#3b82f6',
};

const TOOLTIP_STYLE = {
  background: '#161f31',
  border: '1px solid #2d3c56',
  borderRadius: 8,
};

export default function AnalyticsPage() {
  const [range, setRange] = useState('7d');
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAnalytics(selectedRange) {
    setLoading(true);
    setError('');
    try {
      const [ovRes, trRes] = await Promise.all([
        api.get(`/analytics/overview?range=${selectedRange}`),
        api.get(`/analytics/trends?range=${selectedRange}`),
      ]);
      setOverview(ovRes.data);
      setTrends(trRes.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load analytics.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics(range);
  }, [range]);

  if (loading && !overview) return <LoadingState message="Calculating live analytics..." />;

  return (
    <div>
      <div className="toolbar">
        <p className="muted" style={{ margin: 0 }}>
          Live MongoDB aggregations across monitored checks and incident lifecycle timestamps.
        </p>
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            { key: '24h', label: 'Last 24h' },
            { key: '7d', label: 'Last 7 days' },
            { key: '30d', label: 'Last 30 days' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={`btn btn-sm ${range === opt.key ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setRange(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => loadAnalytics(range)} />

      <div className="stats-grid">
        <StatCard
          label="Total Incidents"
          value={overview?.totalIncidents ?? 0}
          sub={`${overview?.activeIncidents ?? 0} active · ${overview?.resolvedIncidents ?? 0} resolved`}
          icon={AlertTriangle}
        />
        <StatCard
          label="Service Availability"
          value={
            overview?.availabilityPercent !== null && overview?.availabilityPercent !== undefined
              ? `${overview.availabilityPercent}%`
              : '—'
          }
          sub={`${overview?.totalChecks ?? 0} health checks recorded`}
          icon={CheckCircle2}
          accentColor="#10b981"
        />
        <StatCard
          label="Avg Response Time"
          value={
            overview?.avgResponseTimeMs !== null && overview?.avgResponseTimeMs !== undefined
              ? `${overview.avgResponseTimeMs} ms`
              : '—'
          }
          sub="Across all monitored endpoints"
          icon={Activity}
        />
        <StatCard
          label="Avg Resolution Time (MTTR)"
          value={
            overview?.avgResolutionTimeMinutes !== null &&
            overview?.avgResolutionTimeMinutes !== undefined
              ? `${overview.avgResolutionTimeMinutes} min`
              : '—'
          }
          sub="Resolved / Closed incidents"
          icon={Clock}
        />
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Incident Frequency Trend</h3>
          </div>
          {!trends?.dailyIncidents?.length ? (
            <EmptyState
              title="No incidents in this period"
              description="Incident frequency will chart automatically once failures occur."
            />
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <AreaChart data={trends.dailyIncidents}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="incidents"
                    stroke="#ef4444"
                    fill="rgba(239,68,68,0.22)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Average Response Time Trend (ms)</h3>
          </div>
          {!trends?.responseTrend?.length ? (
            <EmptyState
              title="No health-check data yet"
              description="Register and check endpoints to see latency trends over time."
            />
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <LineChart data={trends.responseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="avgResponseTimeMs"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Incidents by Severity</h3>
          </div>
          {!trends?.bySeverity?.length ? (
            <EmptyState
              title="No severity data yet"
              description="Severity counts appear once incidents are detected."
            />
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <BarChart data={trends.bySeverity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {trends.bySeverity.map((entry, idx) => (
                      <Cell key={idx} fill={SEVERITY_COLORS[entry.name] || '#3b82f6'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Frequently Failing Services</h3>
          </div>
          {!trends?.failingServices?.length ? (
            <EmptyState
              title="No failing services"
              description="Top services by incident count will appear here."
            />
          ) : (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <BarChart data={trends.failingServices} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2a3d" />
                  <XAxis type="number" stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <YAxis
                    dataKey="serviceName"
                    type="category"
                    stroke="#94a3b8"
                    fontSize={12}
                    width={120}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="incidents" fill="#f97316" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
