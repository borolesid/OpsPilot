
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { SeverityBadge } from '../common/Badges';

function formatRelative(dateStr) {
  const diffSec = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000
  );

  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;

  return new Date(dateStr).toLocaleDateString();
}

export default function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const navigate = useNavigate();
  const wrapperRef = useRef(null);

  async function fetchNotifications() {
    try {
      const { data } = await api.get('/notifications');

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Quietly ignore transient polling failures
    }
  }

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(fetchNotifications, 30000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleOutside(e) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutside);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  function handleToggle() {
    const next = !open;
    setOpen(next);

    if (next) {
      fetchNotifications();
    }
  }

  async function handleClickNotification(item) {
    console.log('Clicked notification:', item);
    if (!item.isRead) {
      try {
        await api.patch(`/notifications/${item._id}/read`);

        setNotifications((prev) =>
          prev.map((n) =>
            n._id === item._id
              ? { ...n, isRead: true }
              : n
          )
        );

        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore notification read errors
      }
    }

    setOpen(false);

    // Support both populated objects and plain IDs
    const incidentId =
      typeof item.relatedIncident === 'object'
        ? item.relatedIncident?._id
        : item.relatedIncident;

    const serviceId =
      typeof item.relatedService === 'object'
        ? item.relatedService?._id
        : item.relatedService;

    if (incidentId) {
      navigate(`/incidents/${incidentId}`);
    } else if (serviceId) {
      navigate(`/services/${serviceId}`);
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.patch('/notifications/read-all');

      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true }))
      );

      setUnreadCount(0);
    } catch {
      // Ignore errors
    }
  }

  return (
    <div className="notif-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className="icon-btn"
        onClick={handleToggle}
        aria-label="Notifications"
      >
        <Bell size={17} />

        {unreadCount > 0 && (
          <span className="notif-count">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown">
          <div className="notif-header">
            <strong style={{ fontSize: 13 }}>
              Notifications ({unreadCount} unread)
            </strong>

            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleMarkAllRead}
              >
                <CheckCheck size={13} />
                Mark all read
              </button>
            )}
          </div>

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div
                className="state-box"
                style={{ padding: 28 }}
              >
                <span className="subtle">
                  No notifications yet.
                </span>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item._id}
                  className={`notif-item ${!item.isRead ? 'unread' : ''
                    } ${item.severity === 'Critical'
                      ? 'critical'
                      : ''
                    }`}
                  onClick={() => handleClickNotification(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleClickNotification(item);
                    }
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <SeverityBadge severity={item.severity} />

                    <span className="subtle">
                      {formatRelative(item.createdAt)}
                    </span>
                  </div>

                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 13,
                      marginBottom: 2,
                    }}
                  >
                    {item.title}
                  </div>

                  <div
                    className="subtle"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.message}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}