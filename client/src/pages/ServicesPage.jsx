import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/Badges';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';
import Modal from '../components/common/Modal';

const EMPTY_FORM = {
  name: '',
  url: '',
  description: '',
  criticality: 'medium',
  expectedStatus: '',
  checkIntervalSeconds: 60,
  timeoutMs: 5000,
  degradedThresholdMs: 1500,
  failureThreshold: 3,
  monitoringEnabled: true,
};

export default function ServicesPage() {
  const { isAdmin } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [checkingId, setCheckingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadServices() {
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get('/services', { params });
      setServices(data.services || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load services.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices();
  }, [statusFilter]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(svc) {
    setEditingId(svc._id);
    setForm({
      name: svc.name,
      url: svc.url,
      description: svc.description || '',
      criticality: svc.criticality || 'medium',
      expectedStatus: svc.expectedStatus ?? '',
      checkIntervalSeconds: svc.checkIntervalSeconds ?? 60,
      timeoutMs: svc.timeoutMs ?? 5000,
      degradedThresholdMs: svc.degradedThresholdMs ?? 1500,
      failureThreshold: svc.failureThreshold ?? 3,
      monitoringEnabled: svc.monitoringEnabled,
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        expectedStatus: form.expectedStatus === '' ? null : Number(form.expectedStatus),
        checkIntervalSeconds: Number(form.checkIntervalSeconds),
        timeoutMs: Number(form.timeoutMs),
        degradedThresholdMs: Number(form.degradedThresholdMs),
        failureThreshold: Number(form.failureThreshold),
      };
      if (editingId) {
        await api.put(`/services/${editingId}`, payload);
        setFeedback('Service updated successfully.');
      } else {
        await api.post('/services', payload);
        setFeedback('Service registered. Monitoring will check it shortly.');
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      setError(getApiError(err, 'Could not save service.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckNow(svc) {
    setCheckingId(svc._id);
    setFeedback('');
    setError('');
    try {
      const { data } = await api.post(`/services/${svc._id}/check-now`);
      const extra =
        data.incidentAction === 'created'
          ? ` Auto-created incident ${data.incidentCode}!`
          : data.incidentAction === 'deduplicated'
          ? ' Updated existing active incident (duplicate prevented).'
          : data.incidentAction === 'recovered'
          ? ' Service recovered automatically!'
          : '';
      setFeedback(
        `Checked ${svc.name}: ${data.check.status} (${data.check.responseTimeMs} ms${
          data.check.httpStatus ? `, HTTP ${data.check.httpStatus}` : ''
        }).${extra}`
      );
      await loadServices();
    } catch (err) {
      setError(getApiError(err, 'Health check failed to run.'));
    } finally {
      setCheckingId(null);
    }
  }

  async function handleToggle(svc) {
    try {
      await api.patch(`/services/${svc._id}/toggle`);
      setFeedback(
        `Monitoring ${svc.monitoringEnabled ? 'paused' : 'enabled'} for ${svc.name}.`
      );
      await loadServices();
    } catch (err) {
      setError(getApiError(err, 'Could not toggle monitoring.'));
    }
  }

  async function handleDelete(svc) {
    if (!window.confirm(`Delete "${svc.name}" and its check history?`)) return;
    try {
      await api.delete(`/services/${svc._id}`);
      setFeedback(`Deleted ${svc.name}.`);
      await loadServices();
    } catch (err) {
      setError(getApiError(err, 'Could not delete service.'));
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="filters-row">
          <input
            className="input"
            placeholder="Search name or URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadServices()}
            style={{ width: 220 }}
          />
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Online">Online</option>
            <option value="Degraded">Degraded</option>
            <option value="Offline">Offline</option>
            <option value="Unknown">Unknown</option>
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadServices}>
            <RefreshCw size={14} /> Search
          </button>
        </div>

        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> Register Service
          </button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadServices} />
      {feedback && <div className="banner banner-success">{feedback}</div>}

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <LoadingState message="Loading monitored services..." />
        ) : services.length === 0 ? (
          <EmptyState
            icon={Server}
            title="No monitored services found"
            description="Register a website or API endpoint to begin automated availability checks and response-time tracking."
            action={
              isAdmin && (
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
                  <Plus size={14} /> Register Service
                </button>
              )
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Uptime</th>
                  <th>Latency</th>
                  <th>Interval</th>
                  <th>Monitoring</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((svc) => (
                  <tr key={svc._id}>
                    <td>
                      <Link to={`/services/${svc._id}`} style={{ fontWeight: 600, color: '#60a5fa' }}>
                        {svc.name}
                      </Link>
                      <div className="mono subtle">{svc.url}</div>
                      <span className="tag" style={{ marginTop: 4 }}>
                        {svc.criticality} criticality
                      </span>
                      {svc.activeIncidents > 0 && (
                        <span className="badge badge-offline">{svc.activeIncidents} active</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={svc.status} />
                      {svc.consecutiveFailures > 0 && svc.status !== 'Offline' && (
                        <div className="subtle" style={{ marginTop: 3 }}>
                          {svc.consecutiveFailures}/{svc.failureThreshold} failures
                        </div>
                      )}
                    </td>
                    <td className="mono">
                      {svc.uptimePercent !== null ? `${svc.uptimePercent}%` : '—'}
                      <div className="subtle">{svc.totalChecks} checks</div>
                    </td>
                    <td className="mono">
                      {svc.lastResponseTimeMs !== null ? `${svc.lastResponseTimeMs} ms` : '—'}
                      {svc.lastHttpStatus && (
                        <div className="subtle">HTTP {svc.lastHttpStatus}</div>
                      )}
                    </td>
                    <td className="subtle">{svc.checkIntervalSeconds}s</td>
                    <td>
                      <span
                        className={`badge ${
                          svc.monitoringEnabled ? 'badge-online' : 'badge-unknown'
                        }`}
                      >
                        {svc.monitoringEnabled ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleCheckNow(svc)}
                              disabled={checkingId === svc._id}
                              title="Run live health check now"
                            >
                              <RefreshCw size={13} />
                              {checkingId === svc._id ? 'Checking...' : 'Check'}
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleToggle(svc)}
                              title={svc.monitoringEnabled ? 'Pause monitoring' : 'Enable monitoring'}
                            >
                              {svc.monitoringEnabled ? <Pause size={14} /> : <Play size={14} />}
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openEditModal(svc)}
                              title="Edit service"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => handleDelete(svc)}
                              title="Delete service"
                              style={{ color: '#f87171' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editingId ? 'Edit Monitored Service' : 'Register New Service'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          <div className="field">
            <label>Service Name *</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Payment API"
              required
            />
          </div>
          <div className="field">
            <label>Endpoint URL *</label>
            <input
              className="input mono"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://example.com or http://localhost:5000/api/demo-target"
              required
            />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional description of what this endpoint serves"
            />
          </div>

          <div className="form-row">
            <div className="field">
              <label>Criticality (drives severity)</label>
              <select
                className="select"
                value={form.criticality}
                onChange={(e) => setForm({ ...form, criticality: e.target.value })}
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="field">
              <label>Expected HTTP Status (optional)</label>
              <input
                className="input"
                type="number"
                min={100}
                max={599}
                value={form.expectedStatus}
                onChange={(e) => setForm({ ...form, expectedStatus: e.target.value })}
                placeholder="Default: any 2xx/3xx"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label>Check Interval (seconds)</label>
              <input
                className="input"
                type="number"
                min={15}
                max={3600}
                value={form.checkIntervalSeconds}
                onChange={(e) => setForm({ ...form, checkIntervalSeconds: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Failure Threshold (for auto-incident)</label>
              <input
                className="input"
                type="number"
                min={1}
                max={20}
                value={form.failureThreshold}
                onChange={(e) => setForm({ ...form, failureThreshold: e.target.value })}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label>Timeout (ms)</label>
              <input
                className="input"
                type="number"
                min={1000}
                max={30000}
                value={form.timeoutMs}
                onChange={(e) => setForm({ ...form, timeoutMs: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Degraded Latency Threshold (ms)</label>
              <input
                className="input"
                type="number"
                min={100}
                max={30000}
                value={form.degradedThresholdMs}
                onChange={(e) => setForm({ ...form, degradedThresholdMs: e.target.value })}
              />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.monitoringEnabled}
              onChange={(e) => setForm({ ...form, monitoringEnabled: e.target.checked })}
            />
            <span>Enable scheduled monitoring immediately</span>
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Register Service'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
