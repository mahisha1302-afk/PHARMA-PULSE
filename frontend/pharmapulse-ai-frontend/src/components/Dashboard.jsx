import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import {
  Users,
  Gauge,
  TrendingUp,
  AlertTriangle,
  Award,
  Calendar,
  Filter,
  RefreshCw,
  Layers,
  BarChart3,
  Activity,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import RepList from './RepList';
import InfoTooltip from './InfoTooltip';
import { METRIC_DEFINITIONS } from '../utils/metricDefinitions';

const PERF_COLORS = {
  'High Performer': '#34d399',
  'Performing Well': '#38bdf8',
  'Needs Coaching': '#fbbf24',
  'At Risk': '#f87171',
};

const GROWTH_COLORS = ['#f87171', '#fb923c', '#94a3b8', '#38bdf8', '#34d399'];

function KpiCard({ icon: Icon, label, value, subValue, note, progress, type, progressColor, tooltipDef, target }) {
  return (
    <div className={`kpi ${type || ''}`}>
      <div className="kpiTop">
        <div className="kpiTitleGroup">
          <span>{label}</span>
          {tooltipDef && <InfoTooltip def={tooltipDef} />}
        </div>
        <div className="kpiIcon">
          <Icon size={18} />
        </div>
      </div>
      <strong>{value}</strong>
      {subValue && (
        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', marginTop: -2, marginBottom: 4 }}>
          {subValue}
        </div>
      )}
      <small className={type === 'success' ? 'positive' : type === 'danger' ? 'negative' : ''}>
        {note}
      </small>
      {progress !== undefined && (
        <div className="targetBarContainer" style={{ marginTop: 8 }}>
          <div className="progressTrack">
            <div
              className="progressFill"
              style={{
                width: `${Math.min(progress, 100)}%`,
                background: progressColor || (progress >= 80 ? 'var(--green)' : progress >= 60 ? 'var(--amber)' : 'var(--red)'),
              }}
            />
            {target && <div className="targetMarker" style={{ left: `${target}%` }} title={`Target: ${target}%`} />}
          </div>
          {target && (
            <div className="targetMetaRow">
              <span>Actual: {typeof progress === 'number' ? progress.toFixed(1) : progress}%</span>
              <span>Target: {target}%</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Dashboard({ navigateTo, notify, currentUser }) {
  const { data: filtersData } = useApi('/dashboard/filters');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedManager, setSelectedManager] = useState('');
  const [selectedTeam, setSelectedTeam] = useState('');

  // Build query string
  const queryParams = new URLSearchParams();
  if (selectedMonth) queryParams.set('month_year', selectedMonth);
  if (selectedManager) queryParams.set('manager', selectedManager);
  if (selectedTeam) queryParams.set('sales_team', selectedTeam);
  const qStr = queryParams.toString() ? `?${queryParams.toString()}` : '';

  const { data: summary, loading: sumLoading, error: sumError, refetch: refetchSum } = useApi(`/dashboard/summary${qStr}`);
  const { data: trends, loading: trendLoading } = useApi(`/dashboard/trends${qStr}`);
  const { data: distribution, loading: distLoading } = useApi(`/dashboard/distribution${qStr}`);

  if (sumLoading && !summary) {
    return (
      <div className="content" style={{ textAlign: 'center', paddingTop: 80 }}>
        <RefreshCw size={28} color="#38bdf8" style={{ animation: 'spin 1.2s linear infinite', marginBottom: 12 }} />
        <p style={{ color: '#8da2be', fontSize: 14 }}>Loading sales operations intelligence...</p>
      </div>
    );
  }

  if (sumError) {
    return (
      <div className="content">
        <div className="panel dangerPanel" style={{ padding: 28, borderRadius: 12 }}>
          <AlertTriangle size={24} color="#f87171" style={{ marginBottom: 10 }} />
          <h2 style={{ fontSize: 16, color: '#f87171' }}>Data Temporarily Unavailable</h2>
          <p style={{ color: '#8da2be', marginTop: 6 }}>
            Unable to connect to Databricks backend: {sumError.message}
          </p>
          <button className="primaryBtn" onClick={refetchSum} style={{ marginTop: 16 }}>
            <RefreshCw size={14} /> Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const currentPeriod = summary?.month_year || selectedMonth || '2025-12';
  const compliance = summary?.avg_compliance_pct || 0;
  const rxGrowthPct = summary?.total_rx_growth_pct || 0;
  const rxGrowthUnits = summary?.total_rx_growth || 0;
  const totalRxUnits = summary?.total_current_month_rx || 0;

  return (
    <div className="content">
      {/* Filters Bar */}
      <div className="filterBar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#38bdf8', fontWeight: 700, fontSize: 12, marginRight: 8 }}>
          <Filter size={15} /> FILTERS:
        </div>

        <div className="filterGroup">
          <span className="filterLabel">Period:</span>
          <select
            className="filterSelect"
            value={selectedMonth || currentPeriod}
            onChange={(e) => setSelectedMonth(e.target.value)}
          >
            {filtersData?.months?.map((m) => (
              <option key={m} value={m}>
                {m} {m === filtersData.months[0] ? '(Latest)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="filterGroup">
          <span className="filterLabel">Manager:</span>
          <select
            className="filterSelect"
            value={selectedManager}
            onChange={(e) => setSelectedManager(e.target.value)}
          >
            <option value="">All Managers</option>
            {filtersData?.managers?.map((mgr) => (
              <option key={mgr} value={mgr}>{mgr}</option>
            ))}
          </select>
        </div>

        <div className="filterGroup">
          <span className="filterLabel">Sales Team:</span>
          <select
            className="filterSelect"
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
          >
            <option value="">All Teams</option>
            {filtersData?.sales_teams?.map((team) => (
              <option key={team} value={team}>{team}</option>
            ))}
          </select>
        </div>

        {(selectedMonth || selectedManager || selectedTeam) && (
          <button
            className="ghostBtn"
            onClick={() => {
              setSelectedMonth('');
              setSelectedManager('');
              setSelectedTeam('');
            }}
            style={{ marginLeft: 'auto', padding: '5px 12px', fontSize: 11 }}
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Top 5 KPI Cards - 3-Layer Enhanced Executive Cards */}
      <section className="kpis">
        <KpiCard
          icon={Users}
          label="TOTAL REPS"
          value={summary?.total_reps ?? 13}
          note={`${summary?.total_hcps ?? 500} Total HCPs in territory panel`}
        />

        <KpiCard
          icon={Gauge}
          label={METRIC_DEFINITIONS.compliance.name}
          tooltipDef={METRIC_DEFINITIONS.compliance}
          value={`${compliance.toFixed(1)}%`}
          note={`Target: 90% (${summary?.total_actual_calls?.toLocaleString() || 0} / ${summary?.total_recommended_calls?.toLocaleString() || 0} calls)`}
          progress={compliance}
          target={90}
          type={compliance >= 60 ? 'success' : 'danger'}
        />

        <KpiCard
          icon={TrendingUp}
          label={METRIC_DEFINITIONS.rxGrowth.name}
          tooltipDef={METRIC_DEFINITIONS.rxGrowth}
          value={`${rxGrowthPct > 0 ? '+' : ''}${rxGrowthPct.toFixed(1)}%`}
          subValue={`${rxGrowthUnits > 0 ? '+' : ''}${Math.round(rxGrowthUnits).toLocaleString()} Rx units`}
          note={`Base prescription volume: ${Math.round(totalRxUnits).toLocaleString()} units`}
          type={rxGrowthPct >= 0 ? 'success' : 'danger'}
        />

        <KpiCard
          icon={AlertTriangle}
          label="REPS NEEDING ATTENTION"
          value={summary?.reps_needing_attention ?? 0}
          note="Low compliance or severe risk HCPs"
          type={summary?.reps_needing_attention > 0 ? 'danger' : ''}
        />

        <KpiCard
          icon={Award}
          label="HIGH PERFORMERS"
          value={summary?.high_performers ?? 0}
          note="High compliance & positive causal Rx lift"
          type="success"
        />
      </section>

      {/* Distribution & Trend Analytics */}
      <section className="grid3">
        {/* Team Performance Distribution */}
        <div className="panel">
          <div className="panelHead">
            <div>
              <h2><Layers size={16} color="#38bdf8" /> TEAM PERFORMANCE TIERS</h2>
              <p>Rule-based categorization for {currentPeriod}</p>
            </div>
          </div>
          <div style={{ height: 210 }}>
            {distribution?.performance_categories ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={distribution.performance_categories}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" stroke="#5c708a" fontSize={11} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    stroke="#8da2be"
                    fontSize={11}
                    width={90}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12, color: 'var(--text)' }}
                    formatter={(val, name, item) => [`${val} reps (${item.payload.percentage}%)`, 'Count']}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {distribution.performance_categories.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PERF_COLORS[entry.label] || '#38bdf8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 70, color: 'var(--text-muted)' }}>Loading chart...</div>
            )}
          </div>
        </div>

        {/* Rx Lift Distribution */}
        <div className="panel">
          <div className="panelHead">
            <div>
              <h2><BarChart3 size={16} color="var(--green)" /> RX LIFT DISTRIBUTION</h2>
              <p>Reps across Rx growth ranges</p>
            </div>
          </div>
          <div style={{ height: 210 }}>
            {distribution?.rx_growth_distribution ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={distribution.rx_growth_distribution}
                  margin={{ top: 10, right: 10, left: -15, bottom: 5 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={10} interval={0} />
                  <YAxis stroke="var(--text-dim)" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12, color: 'var(--text)' }}
                    formatter={(val, name, item) => [`${val} reps (${item.payload.percentage}%)`, 'Reps']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {distribution.rx_growth_distribution.map((entry, index) => (
                      <Cell key={`cell-g-${index}`} fill={GROWTH_COLORS[index] || '#38bdf8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 70, color: 'var(--text-muted)' }}>Loading chart...</div>
            )}
          </div>
        </div>

        {/* Monthly Compliance Trend */}
        <div className="panel">
          <div className="panelHead">
            <div>
              <h2><Activity size={16} color="var(--amber)" /> TEAM COMPLIANCE TREND</h2>
              <p>Weighted historical adherence (2025)</p>
            </div>
          </div>
          <div style={{ height: 210 }}>
            {trends && trends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
                  <defs>
                    <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="month_year" stroke="var(--text-muted)" fontSize={10} tickFormatter={(v) => v.slice(5)} />
                  <YAxis stroke="var(--text-dim)" fontSize={11} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12, color: 'var(--text)' }}
                    formatter={(val) => [`${Number(val).toFixed(1)}%`, 'Compliance']}
                    labelFormatter={(label) => `Month: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="compliance_pct"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#compGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 70, color: '#5c708a' }}>Loading trend...</div>
            )}
          </div>
        </div>
      </section>

      {/* All Reps Performance Table */}
      <section className="panel tablePanel">
        <div className="panelHead">
          <div>
            <h2>{currentUser?.role === 'MANAGER' ? 'MY TEAM PERFORMANCE ROSTER' : 'ALL REPS PERFORMANCE ROSTER'}</h2>
            <p>{currentUser?.role === 'MANAGER' ? 'Performance metrics for representatives reporting to you.' : 'Click any sales representative to open their dedicated deep-dive Performance Dashboard.'}</p>
          </div>
        </div>
        <RepList navigateTo={navigateTo} />
      </section>
    </div>
  );
}
