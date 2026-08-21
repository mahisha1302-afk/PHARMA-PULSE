import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { Bell, AlertTriangle, AlertCircle, CheckCircle, Target, RefreshCw, Sliders, User } from 'lucide-react';

const CATEGORY_META = {
  'Critical Risk': {
    color: '#f87171',
    bg: 'rgba(248,113,113,0.08)',
    border: 'rgba(248,113,113,0.25)',
    icon: AlertTriangle,
    badge: 'critical',
  },
  'Misallocated Effort': {
    color: '#fbbf24',
    bg: 'rgba(251,191,36,0.08)',
    border: 'rgba(251,191,36,0.25)',
    icon: AlertCircle,
    badge: 'warning',
  },
  'Missed Opportunity': {
    color: '#67a7ff',
    bg: 'rgba(103,167,255,0.08)',
    border: 'rgba(103,167,255,0.25)',
    icon: Target,
    badge: 'info',
  },
  'On Track': {
    color: '#48bd83',
    bg: 'rgba(72,189,131,0.08)',
    border: 'rgba(72,189,131,0.25)',
    icon: CheckCircle,
    badge: 'success',
  },
};

const ACTION_COLOR = {
  increase: '#48bd83',
  reduce: '#f87171',
  maintain: '#94a3b8',
};

function CategoryFilter({ active, onSelect }) {
  const categories = ['All', 'Critical Risk', 'Misallocated Effort', 'Missed Opportunity', 'On Track'];
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
      {categories.map((cat) => {
        const meta = cat !== 'All' ? CATEGORY_META[cat] : null;
        const isActive = active === cat;
        return (
          <button
            key={cat}
            onClick={() => onSelect(cat)}
            style={{
              padding: '6px 14px',
              borderRadius: 20,
              border: `1px solid ${isActive ? meta?.color || '#67a7ff' : 'rgba(255,255,255,0.1)'}`,
              background: isActive ? meta?.bg || 'rgba(103,167,255,0.1)' : 'transparent',
              color: isActive ? meta?.color || '#67a7ff' : '#94a3b8',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: isActive ? 600 : 400,
              transition: 'all 0.15s ease',
            }}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}

export default function SmartAlerts({ navigateTo }) {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const { data: alerts, loading, error, refetch } = useApi('/alerts?limit=500');

  if (loading) {
    return (
      <div className="content" style={{ textAlign: 'center', paddingTop: 60 }}>
        <RefreshCw size={24} color="#38bdf8" style={{ animation: 'spin 1s linear infinite', marginBottom: 12 }} />
        <p style={{ color: '#94a3b8' }}>Loading smart alerts from EffectivenessDNA pipeline…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="content">
        <div className="panel dangerPanel" style={{ padding: 24, borderRadius: 12 }}>
          <AlertTriangle size={20} style={{ marginRight: 10, verticalAlign: 'middle' }} />
          <b>Data temporarily unavailable.</b>
          <p style={{ marginTop: 8, color: '#94a3b8' }}>
            The smart alerts service returned an error: {error.message}
          </p>
          <button className="ghostBtn" onClick={refetch} style={{ marginTop: 14 }}>
            <RefreshCw size={15} style={{ marginRight: 6 }} /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!alerts || alerts.length === 0) {
    return (
      <div className="content">
        <div style={{ textAlign: 'center', paddingTop: 60, color: '#94a3b8' }}>
          <Bell size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
          <p>No alerts found.</p>
        </div>
      </div>
    );
  }

  // Counts for header
  const counts = alerts.reduce((acc, a) => {
    acc[a.primary_alert_category] = (acc[a.primary_alert_category] || 0) + 1;
    return acc;
  }, {});

  const filtered = categoryFilter === 'All'
    ? alerts
    : alerts.filter((a) => a.primary_alert_category === categoryFilter);

  return (
    <div className="content">
      {/* Summary counts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
        {Object.entries(CATEGORY_META).map(([cat, meta]) => {
          const Icon = meta.icon;
          return (
            <div
              key={cat}
              onClick={() => setCategoryFilter(cat === categoryFilter ? 'All' : cat)}
              style={{
                background: meta.bg,
                border: `1px solid ${meta.border}`,
                borderRadius: 12,
                padding: '16px 18px',
                cursor: 'pointer',
                transition: 'transform 0.12s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Icon size={15} color={meta.color} />
                <span style={{ fontSize: 11, color: meta.color, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {cat}
                </span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: meta.color }}>
                {counts[cat] || 0}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>HCPs</div>
            </div>
          );
        })}
      </div>

      {/* Filter bar */}
      <CategoryFilter active={categoryFilter} onSelect={setCategoryFilter} />

      {/* Alert table */}
      <div className="panel tablePanel" style={{ padding: 0 }}>
        <div className="panelHead" style={{ padding: '16px 20px' }}>
          <div>
            <h2 style={{ fontSize: 15 }}>
              <Bell size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
              {categoryFilter === 'All' ? `All Alerts (${filtered.length})` : `${categoryFilter} (${filtered.length})`}
            </h2>
            <p style={{ fontSize: 12, marginTop: 2 }}>
              Optimized call targets sourced from Databricks <code style={{ fontSize: 11, background: 'rgba(255,255,255,0.05)', padding: '1px 5px', borderRadius: 4 }}>optimization_results.allocated_calls</code>
            </p>
          </div>
        </div>
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                <th>HCP</th>
                <th>REP</th>
                <th>TERRITORY</th>
                <th>CATEGORY</th>
                <th>COMPLIANCE</th>
                <th>CURRENT CALLS</th>
                <th>OPTIMIZED CALLS</th>
                <th>CAUSAL EFFECT</th>
                <th>ACTION</th>
                <th>ALERT RATIONALE</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a, i) => {
                const meta = CATEGORY_META[a.primary_alert_category] || {};
                const callDelta = (a.allocated_calls ?? 0) - (a.current_calls ?? 0);
                return (
                  <tr key={i}>
                    <td><b>HCP {a.hcp_id}</b></td>
                    <td>
                      <button
                        onClick={() => navigateTo && navigateTo('rep', { rep: a.rep_id })}
                        style={{ color: '#38bdf8', fontWeight: 600, textDecoration: 'underline', padding: 0 }}
                      >
                        {a.rep_id}
                      </button>
                    </td>
                    <td>{a.territory}</td>
                    <td>
                      <span
                        style={{
                          color: meta.color,
                          background: meta.bg,
                          border: `1px solid ${meta.border}`,
                          borderRadius: 6,
                          padding: '2px 8px',
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {a.primary_alert_category}
                      </span>
                    </td>
                    <td>
                      <span style={{ color: (a.compliance_pct || 0) < 50 ? '#f87171' : '#48bd83', fontWeight: 600 }}>
                        {a.compliance_pct != null ? `${a.compliance_pct.toFixed(0)}%` : '—'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>{a.current_calls ?? '—'}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          color: callDelta > 0 ? '#48bd83' : callDelta < 0 ? '#f87171' : '#94a3b8',
                        }}
                      >
                        {a.allocated_calls ?? '—'}
                        {callDelta !== 0 && (
                          <span style={{ fontSize: 11, marginLeft: 4, opacity: 0.75 }}>
                            ({callDelta > 0 ? '+' : ''}{callDelta})
                          </span>
                        )}
                      </span>
                    </td>
                    <td
                      style={{
                        color: (a.marginal_effect_per_call || 0) > 0 ? '#48bd83' : '#f87171',
                        fontWeight: 600,
                      }}
                    >
                      {a.marginal_effect_per_call != null ? a.marginal_effect_per_call.toFixed(2) : '—'}
                    </td>
                    <td>
                      <span
                        style={{
                          color: ACTION_COLOR[a.recommendation] || '#94a3b8',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                        }}
                      >
                        {a.recommendation ?? '—'}
                      </span>
                    </td>
                    <td style={{ maxWidth: 320, fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                      {a.alert_rationale}
                    </td>
                    <td>
                      <button
                        className="viewBtn"
                        onClick={() => navigateTo && navigateTo('whatif', { hcp: a.hcp_id, rep: a.rep_id })}
                      >
                        Simulate
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
