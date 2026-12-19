import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Activity, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/api';
import { ErrorBanner } from '../components/common/Feedback';

export default function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/');
    } catch (err) {
      setError(getApiError(err, 'Could not create account.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <div className="brand-icon">
            <Activity size={20} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20 }}>OpsPilot</h1>
            <span className="subtle">Intelligent IT Operations Platform</span>
          </div>
        </div>

        <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Create engineer account</h2>
        <p className="muted" style={{ margin: '0 0 20px', fontSize: 13 }}>
          New accounts start with the <strong>Engineer</strong> role. An administrator can upgrade roles later.
        </p>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              className="input"
              type="text"
              placeholder="Alex Patel"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder="alex@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password (min 6 characters)</label>
            <input
              id="password"
              className="input"
              type="password"
              placeholder="Create a strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 6 }}
            disabled={submitting}
          >
            <UserPlus size={16} />
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="subtle" style={{ textAlign: 'center', marginTop: 18 }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#60a5fa', fontWeight: 500 }}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
