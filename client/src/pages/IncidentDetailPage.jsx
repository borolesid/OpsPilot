import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, MessageSquarePlus, Save } from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { IncidentStatusBadge, SeverityBadge } from '../components/common/Badges';
import { ErrorBanner, LoadingState } from '../components/common/Feedback';
import AiAnalysisCard from '../components/incidents/AiAnalysisCard';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const [incident, setIncident] = useState(null);
  const isClosed = incident?.status === 'Closed';
  const [similarIncidents, setSimilarIncidents] = useState([]);
  const [matchingArticles, setMatchingArticles] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [noteText, setNoteText] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  async function loadIncident() {
    setError('');
    try {
      const { data } = await api.get(`/incidents/${id}`);
      setIncident(data.incident);
      setSimilarIncidents(data.similarIncidents || []);
      setMatchingArticles(data.matchingArticles || []);
      setResolutionText(data.incident.resolution || '');

      if (isAdmin) {
        const usersRes = await api.get('/users');
        setUsers(usersRes.data.users || []);
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load incident details.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncident();
  }, [id]);

  async function handleStatusChange(newStatus) {
    setError('');
    try {
      const { data } = await api.patch(`/incidents/${id}/status`, { status: newStatus });
      setIncident(data.incident);
      setNotice(`Incident status updated to "${newStatus}".`);
    } catch (err) {
      setError(getApiError(err, 'Could not update status.'));
    }
  }

  async function handleSeverityChange(newSeverity) {
    setError('');
    try {
      const { data } = await api.patch(`/incidents/${id}/severity`, { severity: newSeverity });
      setIncident(data.incident);
      setNotice(`Priority updated to "${newSeverity}".`);
    } catch (err) {
      setError(getApiError(err, 'Could not update priority.'));
    }
  }

  async function handleAssign(assigneeId) {
    setError('');
    try {
      const { data } = await api.patch(`/incidents/${id}/assign`, {
        assigneeId: assigneeId || null,
      });
      setIncident(data.incident);
      setNotice(assigneeId ? 'Incident assigned and engineer notified.' : 'Incident unassigned.');
    } catch (err) {
      setError(getApiError(err, 'Could not assign incident.'));
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setError('');
    try {
      const { data } = await api.post(`/incidents/${id}/notes`, { text: noteText.trim() });
      setIncident(data.incident);
      setNoteText('');
      setNotice('Investigation note added.');
    } catch (err) {
      setError(getApiError(err, 'Could not add note.'));
    }
  }

  async function handleSaveResolution(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.patch(`/incidents/${id}/resolution`, {
        resolution: resolutionText,
      });
      setIncident(data.incident);
      setNotice('Resolution details saved.');
    } catch (err) {
      setError(getApiError(err, 'Could not save resolution.'));
    }
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setError('');
    try {
      const { data } = await api.post(`/incidents/${id}/analyze`);
      setIncident((prev) => ({
        ...prev,
        aiAnalysis: data.aiAnalysis,
        history: data.history || prev.history,
      }));
      setSimilarIncidents(data.similarIncidents || []);
      setMatchingArticles(data.matchingArticles || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to run incident analysis.'));
    } finally {
      setAnalyzing(false);
    }
  }

  if (loading) return <LoadingState message="Loading incident details..." />;
  if (!incident) return <ErrorBanner message={error || 'Incident not found.'} />;

  return (
    <div>
      <div className="toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/incidents" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} /> Back
          </Link>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="mono" style={{ color: '#60a5fa', fontWeight: 700 }}>
                {incident.incidentCode}
              </span>
              <h2 style={{ margin: 0, fontSize: 19 }}>{incident.title}</h2>
              <SeverityBadge severity={incident.severity} />
              <IncidentStatusBadge status={incident.status} />
            </div>
            <div className="subtle">
              Detected {new Date(incident.createdAt).toLocaleString()} · {incident.occurrenceCount}{' '}
              failed checks
            </div>
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadIncident} />
      {notice && <div className="banner banner-success">{notice}</div>}

      {incident.serviceRecovered && (
        <div className="banner banner-success">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            <span>
              <strong>Service Automatically Recovered</strong>
              {incident.recoveredAt && ` at ${new Date(incident.recoveredAt).toLocaleString()}`}.
              Please record the resolution summary and close when verified.
            </span>
          </div>
        </div>
      )}

      <div className="grid-detail">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Failure Details
            </h3>
            <p className="muted" style={{ marginTop: 0 }}>
              {incident.description}
            </p>
            <div
              style={{
                padding: 12,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border)',
                borderRadius: 6,
              }}
              className="mono"
            >
              {incident.httpStatus ? `HTTP ${incident.httpStatus} — ` : ''}
              {incident.errorMessage || 'No error message captured.'}
            </div>
          </div>

          <AiAnalysisCard
            analysis={incident.aiAnalysis}
            analyzing={analyzing}
            onAnalyze={handleAnalyze}
          />

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Resolution Details
            </h3>
            <form onSubmit={handleSaveResolution}>
              <div className="field">
                <textarea
                  className="textarea"
                  placeholder="Document root cause, fix applied, and preventative follow-up..."
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-success btn-sm">
                <Save size={14} /> Save Resolution
              </button>
            </form>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Investigation Notes ({incident.notes?.length || 0})
            </h3>
            <form onSubmit={handleAddNote} style={{ marginBottom: 16 }}>
              <div className="field">
                <textarea
                  className="textarea"
                  placeholder="Add an observation, command output, or hypothesis..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <MessageSquarePlus size={14} /> Add Note
              </button>
            </form>

            {(!incident.notes || incident.notes.length === 0) ? (
              <p className="subtle">No investigation notes added yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[...incident.notes].reverse().map((note) => (
                  <div
                    key={note._id}
                    style={{
                      padding: 12,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 4,
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>{note.authorName}</strong>
                      <span className="subtle">
                        {new Date(note.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{note.text}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 14 }}>
              Incident Controls
            </h3>

            <div className="field">
              <label>Status</label>
              <select
                className="select"
                value={incident.status}
                onChange={(e) => handleStatusChange(e.target.value)}
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="field">
              <label>Priority / Severity</label>
              <select
                className="select"
                value={incident.severity}
                onChange={(e) => handleSeverityChange(e.target.value)}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="field">
              <label>Assigned Engineer</label>
              {isAdmin ? (
                <select
                  className="select"
                  value={incident.assignedTo?._id || ''}
                  onChange={(e) => handleAssign(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="input" style={{ background: 'var(--bg-elevated)' }}>
                  {incident.assignedTo?.name || 'Unassigned'}
                </div>
              )}
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label>Affected Service</label>
              {incident.service ? (
                <Link
                  to={`/services/${incident.service._id}`}
                  style={{ color: '#60a5fa', fontWeight: 500 }}
                >
                  {incident.service.name} →
                </Link>
              ) : (
                <span className="subtle">Deleted Service</span>
              )}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Similar Historical Incidents
            </h3>
            {similarIncidents.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>
                No resolved similar incidents yet.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {similarIncidents.map((sim) => (
                  <Link
                    key={sim._id}
                    to={`/incidents/${sim._id}`}
                    style={{
                      padding: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: 7,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 12 }}>
                      <span className="mono" style={{ color: '#60a5fa', marginRight: 5 }}>
                        {sim.incidentCode}
                      </span>
                      {sim.title}
                    </div>
                    {sim.resolution && (
                      <div className="subtle" style={{ marginTop: 3 }}>
                        Fix: {sim.resolution.slice(0, 100)}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12, display: 'flex', gap: 7, alignItems: 'center' }}>
              <BookOpen size={15} /> Recommended KB Articles
            </h3>
            {matchingArticles.length === 0 ? (
              <p className="subtle" style={{ margin: 0 }}>
                No matching knowledge-base articles found.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {matchingArticles.map((art) => (
                  <div
                    key={art._id}
                    style={{
                      padding: 10,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      borderRadius: 7,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{art.title}</div>
                    <div className="subtle" style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}>
                      {art.content.slice(0, 160)}...
                    </div>
                    {art.isDemoData && <span className="tag">Starter KB</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Activity History
            </h3>
            <div className="timeline">
              {[...(incident.history || [])].reverse().map((h) => (
                <div className="timeline-item" key={h._id}>
                  <span className="timeline-dot" />
                  <div>
                    <div style={{ fontSize: 13 }}>{h.message}</div>
                    <div className="subtle">
                      {h.by} · {new Date(h.at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
