import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import api, { getApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Feedback';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadUsers() {
    setError('');
    try {
      const { data } = await api.get('/users');
      setUsers(data.users || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleRoleChange(userId, newRole) {
    setError('');
    setNotice('');
    try {
      await api.patch(`/users/${userId}/role`, { role: newRole });
      setNotice('User role updated.');
      await loadUsers();
    } catch (err) {
      setError(getApiError(err, 'Could not change user role.'));
    }
  }

  return (
    <div>
      <div className="toolbar">
        <p className="muted" style={{ margin: 0 }}>
          Manage administrators and engineers responsible for responding to OpsPilot incidents.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadUsers} />
      {notice && <div className="banner banner-success">{notice}</div>}

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <LoadingState message="Loading users..." />
        ) : users.length === 0 ? (
          <EmptyState icon={Users} title="No users found" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Active Assigned Incidents</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>
                      {u.name}{' '}
                      {u.id === currentUser?.id && <span className="subtle">(you)</span>}
                    </td>
                    <td className="mono subtle">{u.email}</td>
                    <td>
                      <select
                        className="select"
                        value={u.role}
                        disabled={u.id === currentUser?.id}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      >
                        <option value="engineer">Engineer</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="mono">{u.activeIncidents}</td>
                    <td className="subtle">
                      {new Date(u.createdAt).toLocaleDateString()}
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
