import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationPanel from '../notifications/NotificationPanel';

const TITLES = {
  '/': 'Operations Dashboard',
  '/services': 'Monitored Services',
  '/incidents': 'Incident Management',
  '/analytics': 'Analytics & Reporting',
  '/knowledge-base': 'Knowledge Base',
  '/users': 'User & Role Management',
};

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle =
    TITLES[location.pathname] ||
    (location.pathname.startsWith('/services/')
      ? 'Service Health Details'
      : location.pathname.startsWith('/incidents/')
      ? 'Incident Details'
      : 'OpsPilot');

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Activity size={19} />
          </div>
          <div className="brand-text">
            <h1>OpsPilot</h1>
            <span>IT Ops &amp; Response</span>
          </div>
        </div>

        <nav className="sidebar-nav" onClick={() => setSidebarOpen(false)}>
          <div className="nav-section-label">Operations</div>
          <NavLink to="/" end className="nav-link">
            <LayoutDashboard size={17} /> Dashboard
          </NavLink>
          <NavLink to="/services" className="nav-link">
            <Server size={17} /> Services
          </NavLink>
          <NavLink to="/incidents" className="nav-link">
            <AlertTriangle size={17} /> Incidents
          </NavLink>

          <div className="nav-section-label">Intelligence</div>
          <NavLink to="/analytics" className="nav-link">
            <BarChart3 size={17} /> Analytics
          </NavLink>
          <NavLink to="/knowledge-base" className="nav-link">
            <BookOpen size={17} /> Knowledge Base
          </NavLink>

          {isAdmin && (
            <>
              <div className="nav-section-label">Administration</div>
              <NavLink to="/users" className="nav-link">
                <Users size={17} /> Users
              </NavLink>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="badge badge-online" style={{ padding: '2px 7px' }}>
              <span className="badge-dot" /> Monitor Active
            </span>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle Menu"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <h2 className="topbar-title">{pageTitle}</h2>
          </div>

          <div className="topbar-right">
            <NotificationPanel />

            <div className="user-chip">
              <div className="user-avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
              <span className="user-name-hide" style={{ fontWeight: 500, fontSize: 13 }}>
                {user?.name}
              </span>
              <span className={`role-pill ${isAdmin ? 'admin' : ''}`}>{user?.role}</span>
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
