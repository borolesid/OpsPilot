import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, RefreshCw } from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';
import Modal from '../components/common/Modal';

export default function KnowledgeBasePage() {
  const { isAdmin } = useAuth();
  const [articles, setArticles] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'HTTP 5xx', tags: '', content: '' });
  const [saving, setSaving] = useState(false);

  async function loadArticles() {
    setError('');
    try {
      const params = search.trim() ? { search: search.trim() } : {};
      const { data } = await api.get('/kb', { params });
      setArticles(data.articles || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load knowledge base.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadArticles();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/kb', form);
      setForm({ title: '', category: 'HTTP 5xx', tags: '', content: '' });
      setModalOpen(false);
      await loadArticles();
    } catch (err) {
      setError(getApiError(err, 'Could not create article.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="filters-row">
          <input
            className="input"
            placeholder="Search articles or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadArticles()}
            style={{ width: 240 }}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadArticles}>
            <RefreshCw size={14} /> Search
          </button>
        </div>

        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Add Article
          </button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadArticles} />

      {loading ? (
        <LoadingState message="Loading knowledge base..." />
      ) : articles.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No knowledge-base articles yet"
          description="Run `npm run seed` on the backend to load starter troubleshooting guides, or create a custom article."
        />
      ) : (
        <div className="grid-2">
          {articles.map((art) => (
            <div className="card" key={art._id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                <span className="badge badge-info">{art.category}</span>
                {art.isDemoData && <span className="badge badge-degraded">Starter Guide</span>}
              </div>
              <h3 className="card-title" style={{ marginBottom: 8 }}>
                {art.title}
              </h3>
              <div
                className="muted"
                style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginBottom: 12 }}
              >
                {art.content}
              </div>
              <div>
                {(art.tags || []).map((t) => (
                  <span key={t} className="tag">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title="Add Knowledge Base Article"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          <div className="field">
            <label>Title *</label>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <div className="field">
              <label>Category</label>
              <input
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Tags (comma-separated)</label>
              <input
                className="input"
                placeholder="502, 503, timeout"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label>Troubleshooting Steps *</label>
            <textarea
              className="textarea"
              style={{ minHeight: 140 }}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create Article'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
