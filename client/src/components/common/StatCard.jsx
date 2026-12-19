import React from 'react';

export default function StatCard({ label, value, sub, icon: Icon, accentColor }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        {Icon && (
          <span className="stat-icon" style={accentColor ? { color: accentColor } : undefined}>
            <Icon size={17} />
          </span>
        )}
      </div>
      <div className="stat-value" style={accentColor ? { color: accentColor } : undefined}>
        {value}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
