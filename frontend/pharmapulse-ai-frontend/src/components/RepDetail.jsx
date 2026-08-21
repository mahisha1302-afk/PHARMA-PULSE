import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import {
  ShieldCheck,
  Activity,
  Users,
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  Target,
  ArrowLeft,
  Calendar,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Minus,
  MessageSquare,
  Bot,
  Sliders,
  PhoneCall,
  MapPin,
  Briefcase,
  Gauge,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  Legend,
  Cell,
} from 'recharts';
import ShapExplanation from './ShapExplanation';
import RepChatbot from './RepChatbot';
import InfoTooltip from './InfoTooltip';
import { METRIC_DEFINITIONS } from '../utils/metricDefinitions';

const QUADRANT_COLORS = {
  'Missed Opportunity': '#38bdf8',
  'On Track': '#34d399',
  'Critical Risk': '#f87171',
  'Misallocated Effort': '#fbbf24',
};

export default function RepDetail({ repId, navigateTo, notify }) {
  const { data, loading, error, refetch } = useApi(`/reps/${repId}`);
  const { data: hcpMatrix, loading: matrixLoading } = useApi(`/reps/${repId}/hcp-matrix`);
  const { data: coachingData } = useApi(`/reps/${repId}/coaching`);

  const [activeHistoryTab, setActiveHistoryTab] = useState('compliance'); // compliance, rx, calls, effectiveness
  const [selectedHcp, setSelectedHcp] = useState(null);
  const [showChatbot, setShowChatbot] = useState(false);

  if (loading) {
    return (
      <div className="content" style={{ textAlign: 'center', paddingTop: 80, color: '#8da2be' }}>
        <Sparkles size={24} color="#38bdf8" style={{ animation: 'spin 1.2s linear infinite', marginBottom: 12 }} />
        <p>Loading deep-dive performance intelligence for {repId}...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="content">
        <div className="panel dangerPanel" style={{ padding: 24 }}>
          <AlertTriangle size={24} color="#f87171" />
          <h2 style={{ color: '#f87171', marginTop: 8 }}>Error Loading Rep Profile</h2>
          <p style={{ color: '#8da2be', marginTop: 4 }}>{error.message}</p>
          <button className="primaryBtn" onClick={refetch} style={{ marginTop: 14 }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data || !data.profile) {
    return <div className="content">Rep not found.</div>;
  }

  const {
    profile,
    territory,
    latest_effectiveness,
    summary_history,
    effectiveness_history,
    avg_causal_impact,
    priority_hcp_coverage_pct,
    alerts,
    diagnosis,
    diagnosis_summary,
    why_reasons,
  } = data;

  const effectivenessScore = latest_effectiveness?.predicted_effectiveness_score ?? 0;
  const currentMonth = latest_effectiveness?.month_year || '2025-12';
  const latestHist = summary_history?.length ? summary_history[summary_history.length - 1] : {};
  const compliance = latestHist?.avg_compliance_pct ?? latest_effectiveness?.avg_compliance_pct ?? 0;
  const rxGrowthPct = latestHist?.rx_growth_pct ?? latest_effectiveness?.actual_avg_rx_growth_pct ?? 0;
  const rxGrowthUnits = latestHist?.total_rx_growth ?? 0;
  const hcpCoverage = latestHist?.hcp_coverage_pct ?? 0;
  const actualCalls = latestHist?.total_actual_calls ?? 0;
  const recCalls = latestHist?.total_recommended_calls ?? 0;

  const criticalAlerts = alerts?.filter((a) => (a.primary_alert_category || '').toLowerCase().includes('critical')) || [];
  const diagClass = (diagnosis || 'performing-well').toLowerCase().replace(/\s+/g, '-');

  // Scatter plot data formatting
  const matrixPoints = (hcpMatrix || []).map((h) => ({
    ...h,
    x: h.compliance_pct != null ? Math.min(Math.max(h.compliance_pct, 0), 120) : 50,
    y: h.marginal_effect_per_call != null ? h.marginal_effect_per_call : 0,
    z: Math.max(h.allocated_calls || 1, 1),
    color: QUADRANT_COLORS[h.quadrant] || '#38bdf8',
  }));

  const topAttentionHcps = (hcpMatrix || [])
    .slice()
    .sort((a, b) => {
      const pOrder = { 'Critical Risk': 1, 'Missed Opportunity': 2, 'Misallocated Effort': 3, 'On Track': 4 };
      const diff = (pOrder[a.primary_alert_category] || 5) - (pOrder[b.primary_alert_category] || 5);
      if (diff !== 0) return diff;
      return (b.marginal_effect_per_call || 0) - (a.marginal_effect_per_call || 0);
    })
    .slice(0, 8);

  return (
    <div className="content">
      {/* Back button & quick navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="ghostBtn" onClick={() => navigateTo('dashboard')}>
          <ArrowLeft size={15} /> Back to Manager Dashboard
        </button>
        <button className="primaryBtn" onClick={() => setShowChatbot(true)} style={{ background: 'linear-gradient(135deg, #0284c7, #4f46e5)' }}>
          <Bot size={16} /> Open Rep Assistant
        </button>
      </div>

      {/* Rep Hero Header */}
      <div className="repHero">
        <div className="repHeaderInfo">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={`statusBadge ${diagClass}`}>
              {diagnosis || 'Performing Well'}
            </span>
            <span style={{ fontSize: 11, color: '#8da2be', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Calendar size={13} /> {currentMonth}
            </span>
          </div>
          <h1>{profile.rep_id} — {profile.rep_name || 'Sales Representative'}</h1>
          <div className="repMetaRow">
            <span><Briefcase size={14} color="#38bdf8" /> Manager: <b>{profile.manager || '—'}</b></span>
            <span><MapPin size={14} color="#38bdf8" /> Territory: <b>{territory || 'TERR_01'}</b></span>
            <span>Sales Team: <b>{profile.sales_team || 'Alfa'}</b></span>
            <span>Experience: <b>{profile.experience_years} years</b></span>
            <span>Capacity: <b>{profile.monthly_call_capacity} calls/mo</b></span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="ghostBtn" onClick={() => navigateTo('hcps', { rep: profile.rep_id })}>
            <Users size={15} /> Inspect HCPs ({hcpMatrix?.length || 0})
          </button>
          <button className="ghostBtn" onClick={() => navigateTo('coaching', { rep: profile.rep_id })}>
            <Target size={15} /> Optimized Call Plan
          </button>
        </div>
      </div>

      {/* Top 5 KPI Cards for Rep - 3-Layer Enhanced Display */}
      <section className="kpis">
        {/* 1. Call-Plan Compliance */}
        <div className={`kpi ${compliance >= 60 ? 'success' : 'danger'}`}>
          <div className="kpiTop">
            <div className="kpiTitleGroup">
              <span>{METRIC_DEFINITIONS.compliance.name}</span>
              <InfoTooltip def={METRIC_DEFINITIONS.compliance} />
            </div>
            <div className="kpiIcon"><Gauge size={18} /></div>
          </div>
          <strong>{compliance.toFixed(1)}%</strong>
          <small>Target: 90% ({actualCalls} / {recCalls} calls completed)</small>
          <div className="targetBarContainer">
            <div className="progressTrack">
              <div
                className="progressFill"
                style={{
                  width: `${Math.min(compliance, 100)}%`,
                  background: compliance >= 80 ? 'var(--green)' : compliance >= 60 ? 'var(--amber)' : 'var(--red)',
                }}
              />
              <div className="targetMarker" style={{ left: '90%' }} title="Target: 90%" />
            </div>
            <div className="targetMetaRow">
              <span>Actual: {compliance.toFixed(1)}%</span>
              <span>Target: 90%</span>
            </div>
          </div>
        </div>

        {/* 2. Rx Volume Growth */}
        <div className={`kpi ${rxGrowthPct >= 0 ? 'success' : 'danger'}`}>
          <div className="kpiTop">
            <div className="kpiTitleGroup">
              <span>{METRIC_DEFINITIONS.rxGrowth.name}</span>
              <InfoTooltip def={METRIC_DEFINITIONS.rxGrowth} />
            </div>
            <div className="kpiIcon"><TrendingUp size={18} /></div>
          </div>
          <strong>
            {rxGrowthPct > 0 ? '+' : ''}{rxGrowthPct.toFixed(1)}%
            {rxGrowthUnits !== 0 && (
              <span className="kpiSubValue">
                ({rxGrowthUnits > 0 ? '+' : ''}{Math.round(rxGrowthUnits).toLocaleString()} Rx)
              </span>
            )}
          </strong>
          <small className={rxGrowthPct > 0 ? 'positive' : rxGrowthPct < 0 ? 'negative' : ''}>
            {rxGrowthPct >= 0 ? 'Positive territory volume momentum' : 'Declining territory prescription volume'}
          </small>
        </div>

        {/* 3. Predicted Rx Growth (XGBoost ML Score) */}
        <div className="kpi highlight">
          <div className="kpiTop">
            <div className="kpiTitleGroup">
              <span>{METRIC_DEFINITIONS.predictedRxGrowth.name}</span>
              <InfoTooltip def={METRIC_DEFINITIONS.predictedRxGrowth} />
            </div>
            <div className="kpiIcon"><ShieldCheck size={18} /></div>
          </div>
          <strong>
            {effectivenessScore > 0 ? '+' : ''}{effectivenessScore.toFixed(2)}%
          </strong>
          <small>XGBoost ML model score · Higher is better</small>
        </div>

        {/* 4. Avg Causal Impact (EconML Double ML) */}
        <div className="kpi">
          <div className="kpiTop">
            <div className="kpiTitleGroup">
              <span>{METRIC_DEFINITIONS.causalImpact.name}</span>
              <InfoTooltip def={METRIC_DEFINITIONS.causalImpact} />
            </div>
            <div className="kpiIcon"><Activity size={18} /></div>
          </div>
          <strong>
            {avg_causal_impact != null ? `${avg_causal_impact > 0 ? '+' : ''}${avg_causal_impact.toFixed(2)} Rx/call` : '—'}
          </strong>
          <small className={avg_causal_impact > 0 ? 'positive' : 'negative'}>
            {avg_causal_impact > 0 ? 'Estimated incremental Rx lift per additional call' : 'Low marginal return per additional call'}
          </small>
        </div>

        {/* 5. HCP Panel Coverage */}
        <div className={`kpi ${(priority_hcp_coverage_pct || hcpCoverage) >= 60 ? 'success' : 'danger'}`}>
          <div className="kpiTop">
            <div className="kpiTitleGroup">
              <span>{METRIC_DEFINITIONS.hcpCoverage.name}</span>
              <InfoTooltip def={METRIC_DEFINITIONS.hcpCoverage} />
            </div>
            <div className="kpiIcon"><Target size={18} /></div>
          </div>
          <strong>{hcpCoverage.toFixed(1)}%</strong>
          <small>Target: 90% (Panel breadth: {hcpCoverage.toFixed(0)}%)</small>
          <div className="targetBarContainer">
            <div className="progressTrack">
              <div
                className="progressFill"
                style={{
  width: `${Math.min(hcpCoverage || 0, 100)}%`,
  background: hcpCoverage >= 80 ? 'var(--green)' : hcpCoverage >= 60 ? 'var(--amber)' : 'var(--red)',
}}
              />
              <div className="targetMarker" style={{ left: '90%' }} title="Target: 90%" />
            </div>
            <div className="targetMetaRow">
              <span>Actual: {((priority_hcp_coverage_pct || hcpCoverage)).toFixed(1)}%</span>
              <span>Target: 90%</span>
            </div>
          </div>
        </div>
      </section>

      {/* AI Performance Diagnosis Card - Structured 4-Part Layout */}
      <section className="diagnosisCard">
        {/* Part 1: Header with Classification Badge */}
        <div className="diagnosisHeaderRow">
          <div>
            <div className="diagnosisTitle">
              <BrainCircuit size={19} color="var(--blue)" /> AI PERFORMANCE DIAGNOSIS
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0 0' }}>
              Deterministic diagnostic assessment grounded in Databricks Gold execution metrics and ML indicators.
            </p>
          </div>
          <span className={`statusBadge ${diagClass}`} style={{ fontSize: 12, padding: '5px 14px', fontWeight: 700 }}>
            {diagnosis}
          </span>
        </div>

        {/* Part 2: One-Sentence Overall Assessment */}
        <div className="diagnosisLeadSummary">
          {diagnosis_summary}
        </div>

        {/* Part 3: Structured Strengths vs Areas Requiring Attention Grid */}
        <div className="diagnosisGrid">
          {/* Key Strengths */}
          <div className="diagnosisBox strengths">
            <div className="diagnosisBoxHeader">
              <CheckCircle2 size={15} /> KEY STRENGTHS
            </div>
            <ul className="diagnosisList">
              {(data.key_strengths && data.key_strengths.length > 0
                ? data.key_strengths
                : [
                    rxGrowthPct > 0 ? `Rx volume growth: +${rxGrowthPct.toFixed(1)}%` : null,
                    avg_causal_impact > 0 ? `Estimated causal impact: +${avg_causal_impact.toFixed(2)} Rx per additional call` : null,
                    compliance >= 80 ? `Call-plan compliance: ${compliance.toFixed(1)}% (meets target)` : null,
                  ].filter(Boolean)
              ).map((strength, i) => (
                <li key={i} className="diagnosisListItem">
                  <span className="diagnosisBullet" />
                  <span>{strength}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Areas Requiring Attention */}
          <div className="diagnosisBox attention">
            <div className="diagnosisBoxHeader">
              <AlertTriangle size={15} /> AREAS REQUIRING ATTENTION
            </div>
            <ul className="diagnosisList">
              {(data.attention_areas && data.attention_areas.length > 0
                ? data.attention_areas
                : [
                    compliance < 80 ? `Call-plan compliance: ${compliance.toFixed(1)}% vs 90% target` : null,
                    hcpCoverage < 80 ? `HCP panel coverage: ${hcpCoverage.toFixed(1)}% vs 90% target` : null,
                    criticalAlerts.length > 0 ? `Critical Risk HCPs: ${criticalAlerts.length} accounts flagged` : null,
                  ].filter(Boolean)
              ).map((item, i) => (
                <li key={i} className="diagnosisListItem">
                  <span className="diagnosisBullet" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Part 4: Recommended Focus Banner */}
        <div className="diagnosisFocusBanner">
          <Target size={18} color="var(--blue)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <b>RECOMMENDED FOCUS: </b>
            <span>
              {data.recommended_focus ||
                'Improve call-plan execution and HCP panel coverage, prioritizing the Critical Risk HCPs most likely to benefit from additional engagement.'}
            </span>
          </div>
        </div>
      </section>

      {/* Historical Performance Section */}
      <section className="panel">
        <div className="panelHead">
          <div>
            <h2><Activity size={18} color="#38bdf8" /> HISTORICAL PERFORMANCE TRENDS (12 MONTHS)</h2>
            <p>Comprehensive monthly longitudinal trajectory for {profile.rep_id} (Jan – Dec 2025)</p>
          </div>

          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              className={`tabBtn ${activeHistoryTab === 'compliance' ? 'active' : ''}`}
              onClick={() => setActiveHistoryTab('compliance')}
            >
              Compliance Trend
            </button>
            <button
              className={`tabBtn ${activeHistoryTab === 'rx' ? 'active' : ''}`}
              onClick={() => setActiveHistoryTab('rx')}
            >
              Rx Growth & Units
            </button>
            <button
              className={`tabBtn ${activeHistoryTab === 'calls' ? 'active' : ''}`}
              onClick={() => setActiveHistoryTab('calls')}
            >
              Planned vs Actual Calls
            </button>
            <button
              className={`tabBtn ${activeHistoryTab === 'effectiveness' ? 'active' : ''}`}
              onClick={() => setActiveHistoryTab('effectiveness')}
            >
              Effectiveness Score
            </button>
          </div>
        </div>

        <div style={{ height: 260 }}>
          {(!summary_history || summary_history.length === 0) && activeHistoryTab !== 'effectiveness' ? (
            <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#8da2be', fontSize: 13, flexDirection: 'column', gap: 8 }}>
              <Activity size={28} color="#5c708a" />
              <div>No performance history available yet. Active field engagements will generate trend charts.</div>
            </div>
          ) : activeHistoryTab === 'effectiveness' && (!effectiveness_history || effectiveness_history.length === 0) ? (
            <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#8da2be', fontSize: 13, flexDirection: 'column', gap: 8 }}>
              <ShieldCheck size={28} color="#5c708a" />
              <div>No ML model effectiveness history available yet.</div>
            </div>
          ) : (
            <>
              {activeHistoryTab === 'compliance' && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={summary_history} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="repCompGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#34d399" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#34d399" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="month_year" stroke="#8da2be" fontSize={11} tickFormatter={(v) => v ? v.slice(5) : ''} />
                    <YAxis stroke="#5c708a" fontSize={11} domain={[0, 100]} unit="%" />
                    <ReferenceLine y={90} stroke="#fbbf24" strokeDasharray="3 3" label={{ value: 'Target: 90%', fill: '#fbbf24', fontSize: 10, position: 'insideTopRight' }} />
                    <Tooltip contentStyle={{ background: '#0a1424', border: '1px solid #1c2b42', borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="avg_compliance_pct" name="Compliance %" stroke="#34d399" strokeWidth={2.5} fill="url(#repCompGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}

              {activeHistoryTab === 'rx' && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary_history} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="month_year" stroke="#8da2be" fontSize={11} tickFormatter={(v) => v ? v.slice(5) : ''} />
                    <YAxis yAxisId="left" stroke="#5c708a" fontSize={11} unit="%" />
                    <YAxis yAxisId="right" orientation="right" stroke="#5c708a" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0a1424', border: '1px solid #1c2b42', borderRadius: 8, fontSize: 12 }} />
                    <Legend />
                    <ReferenceLine yAxisId="left" y={0} stroke="#5c708a" />
                    <Line yAxisId="left" type="monotone" dataKey="rx_growth_pct" name="Rx Growth %" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line yAxisId="right" type="monotone" dataKey="total_current_month_rx" name="Current Rx Units" stroke="#a78bfa" strokeWidth={2} dot={false} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              )}

              {activeHistoryTab === 'calls' && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary_history} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="month_year" stroke="#8da2be" fontSize={11} tickFormatter={(v) => v ? v.slice(5) : ''} />
                    <YAxis stroke="#5c708a" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0a1424', border: '1px solid #1c2b42', borderRadius: 8, fontSize: 12 }} />
                    <Legend />
                    <Bar dataKey="total_actual_calls" name="Actual Calls" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="total_recommended_calls" name="Recommended Calls" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="missed_calls" name="Missed Calls" fill="#f87171" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}

              {activeHistoryTab === 'effectiveness' && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={effectiveness_history} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#a78bfa" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="month_year" stroke="#8da2be" fontSize={11} tickFormatter={(v) => v ? v.slice(5) : ''} />
                    <YAxis stroke="#5c708a" fontSize={11} domain={[0, 'auto']} />
                    <Tooltip contentStyle={{ background: '#0a1424', border: '1px solid #1c2b42', borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="predicted_effectiveness_score" name="Effectiveness Score" stroke="#a78bfa" strokeWidth={2.5} fill="url(#scoreGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </>
          )}
        </div>
      </section>

      {/* HCP Performance Matrix (4-Quadrant Scatter Plot) */}
      <section className="panel">
        <div className="panelHead">
          <div>
            <h2><Target size={18} color="var(--blue)" /> HCP PERFORMANCE MATRIX (4-QUADRANT LENS)</h2>
            <p>
              Interactive causal attribution map: X-axis = Call Compliance %, Y-axis = Marginal Rx Impact per Call.
              Click any point to inspect details.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#38bdf8' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38bdf8' }} /> Missed Opportunity
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#34d399' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#34d399' }} /> On Track
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#f87171' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f87171' }} /> Critical Risk
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#fbbf24' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#fbbf24' }} /> Misallocated Effort
            </span>
          </div>
        </div>

        <div className="grid2" style={{ alignItems: 'center' }}>
          {/* Scatter Chart Container */}
          <div className="matrixContainer" style={{ height: 380 }}>
            {(!matrixPoints || matrixPoints.length === 0) ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, flexDirection: 'column', gap: 8 }}>
                <Target size={32} color="var(--text-dim)" />
                <div>No HCP assignments available yet. Assigned HCPs will populate the 4-quadrant matrix.</div>
              </div>
            ) : (
              <>
                <div className="matrixGridLabels">
                  <div className="quadLabel q1">Missed Opportunity (Low Adh, High Imp)</div>
                  <div className="quadLabel q2">On Track (High Adh, High Imp)</div>
                  <div className="quadLabel q3">Critical Risk (Low Adh, Low Imp)</div>
                  <div className="quadLabel q4">Misallocated (High Adh, Low Imp)</div>
                </div>

                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="Compliance %"
                      domain={[0, 110]}
                      unit="%"
                      stroke="var(--text-muted)"
                      fontSize={11}
                      label={{ value: 'Call Compliance % (Threshold: 50%)', position: 'bottom', fill: 'var(--text-dim)', fontSize: 11, dy: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="Marginal Rx Impact"
                      stroke="var(--text-muted)"
                      fontSize={11}
                      label={{ value: 'Marginal Rx / Call', angle: -90, position: 'left', fill: 'var(--text-dim)', fontSize: 11, dx: -5 }}
                    />
                    <ZAxis type="number" dataKey="z" range={[50, 180]} />
                    <ReferenceLine x={50} stroke="var(--text-dim)" strokeDasharray="3 3" />
                    <ReferenceLine y={0} stroke="var(--text-dim)" strokeDasharray="3 3" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const d = payload[0].payload;
                          return (
                            <div style={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'var(--text)' }}>
                              <b style={{ color: 'var(--text-heading)', fontSize: 13 }}>HCP {d.hcp_id}</b>
                              <div style={{ color: d.color, fontWeight: 700, margin: '2px 0 4px' }}>{d.quadrant}</div>
                              <div>Compliance: <b>{d.compliance_pct?.toFixed(0)}%</b></div>
                              <div>Marginal Effect: <b>{d.marginal_effect_per_call?.toFixed(2)} Rx/call</b></div>
                              <div>Current vs Optimized: <b>{d.current_calls} → {d.allocated_calls} calls</b></div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Scatter
                      data={matrixPoints}
                      onClick={(pt) => setSelectedHcp(pt)}
                      cursor="pointer"
                    >
                      {matrixPoints.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </>
            )}
          </div>

          {/* Selected HCP Card / Default helper */}
          <div>
            {selectedHcp ? (
              <div style={{ background: 'var(--bg2)', border: `1px solid ${selectedHcp.color}`, borderRadius: 12, padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="statusBadge" style={{ background: `${selectedHcp.color}20`, color: selectedHcp.color, border: `1px solid ${selectedHcp.color}40`, marginBottom: 6 }}>
                      {selectedHcp.quadrant}
                    </span>
                    <h3 style={{ fontSize: 18, color: 'var(--text-heading)', margin: '4px 0' }}>
                      HCP {selectedHcp.hcp_id} {selectedHcp.hcp_name ? `(${selectedHcp.hcp_name})` : ''}
                    </h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                      {selectedHcp.specialty || 'Specialist'} · {selectedHcp.territory} · {selectedHcp.responsiveness_label}
                    </p>
                  </div>
                  <button className="primaryBtn" onClick={() => navigateTo('whatif', { hcp: selectedHcp.hcp_id, rep: profile.rep_id })}>
                    <Sliders size={14} /> What-If Sim
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, margin: '18px 0', background: 'var(--panel)', border: '1px solid var(--line)', padding: 14, borderRadius: 8 }}>
                  <div>
                    <small style={{ color: 'var(--text-muted)', display: 'block' }}>Current Calls</small>
                    <strong style={{ fontSize: 18, color: 'var(--text-heading)' }}>{selectedHcp.current_calls} calls</strong>
                  </div>
                  <div>
                    <small style={{ color: 'var(--text-muted)', display: 'block' }}>Optimized Calls</small>
                    <strong style={{ fontSize: 18, color: selectedHcp.allocated_calls > selectedHcp.current_calls ? 'var(--green)' : selectedHcp.allocated_calls < selectedHcp.current_calls ? 'var(--red)' : 'var(--text-heading)' }}>
                      {selectedHcp.allocated_calls} calls ({selectedHcp.recommendation})
                    </strong>
                  </div>
                  <div>
                    <small style={{ color: 'var(--text-muted)', display: 'block' }}>Compliance</small>
                    <strong style={{ fontSize: 16, color: selectedHcp.compliance_pct >= 50 ? 'var(--green)' : 'var(--red)' }}>
                      {selectedHcp.compliance_pct?.toFixed(0)}%
                    </strong>
                  </div>
                  <div>
                    <small style={{ color: 'var(--text-muted)', display: 'block' }}>Marginal Rx Lift</small>
                    <strong style={{ fontSize: 16, color: selectedHcp.marginal_effect_per_call > 0 ? 'var(--green)' : 'var(--red)' }}>
                      {selectedHcp.marginal_effect_per_call?.toFixed(2)} Rx/call
                    </strong>
                  </div>
                </div>

                <p style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5, background: 'var(--panel)', border: '1px solid var(--line)', padding: 10, borderRadius: 6 }}>
                  <b>Strategic Rationale:</b> {selectedHcp.alert_rationale || `${selectedHcp.quadrant}: Align calls to ${selectedHcp.allocated_calls} to capture maximum prescription yield.`}
                </p>
              </div>
            ) : (
              <div style={{ background: 'var(--bg2)', border: '1px dashed var(--line)', borderRadius: 12, padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
                <Target size={32} color="var(--blue)" style={{ marginBottom: 12, opacity: 0.8 }} />
                <h4 style={{ color: 'var(--text-heading)', fontSize: 14, marginBottom: 6 }}>Click Any Point on the Quadrant Map</h4>
                <p style={{ fontSize: 12, maxWidth: 320, margin: '0 auto', color: 'var(--text-muted)' }}>
                  Select an HCP to view current vs optimized call allocations, marginal treatment impact, and launch interactive What-If simulation.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top HCPs Needing Attention Table */}
      <section className="panel tablePanel">
        <div className="panelHead">
          <div>
            <h2>TOP HCPS NEEDING ATTENTION & REALLOCATION</h2>
            <p>Prioritized according to Critical Risk alerts and highest marginal Rx treatment effect.</p>
          </div>
        </div>
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                <th>HCP ID</th>
                <th>TERRITORY</th>
                <th>RESPONSIVENESS</th>
                <th>CURRENT CALLS</th>
                <th>OPTIMIZED CALLS</th>
                <th>COMPLIANCE</th>
                <th>MARGINAL EFFECT</th>
                <th>ACTION</th>
                <th>ALERT CATEGORY</th>
                <th>SIMULATE</th>
              </tr>
            </thead>
            <tbody>
              {topAttentionHcps.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ padding: '32px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No account attention flags recorded for this representative.
                  </td>
                </tr>
              ) : (
                topAttentionHcps.map((h, i) => {
                  const callDelta = (h.allocated_calls || 0) - (h.current_calls || 0);
                  const qColor = QUADRANT_COLORS[h.primary_alert_category] || '#38bdf8';
                  return (
                    <tr key={i}>
                      <td><b>HCP {h.hcp_id}</b></td>
                      <td><span style={{ fontFamily: 'var(--mono)', color: '#93c5fd' }}>{h.territory}</span></td>
                      <td>{h.responsiveness_label}</td>
                      <td style={{ textAlign: 'center' }}>{h.current_calls ?? 0}</td>
                      <td style={{ textAlign: 'center' }}>
                        <strong style={{ color: callDelta > 0 ? '#34d399' : callDelta < 0 ? '#f87171' : '#94a3b8' }}>
                          {h.allocated_calls ?? 0}
                          {callDelta !== 0 && (
                            <span style={{ fontSize: 10, marginLeft: 4 }}>({callDelta > 0 ? '+' : ''}{callDelta})</span>
                          )}
                        </strong>
                      </td>
                      <td>
                        <span style={{ color: (h.compliance_pct || 0) >= 50 ? '#34d399' : '#f87171', fontWeight: 600 }}>
                          {h.compliance_pct != null ? `${h.compliance_pct.toFixed(0)}%` : '—'}
                        </span>
                      </td>
                      <td style={{ color: (h.marginal_effect_per_call || 0) > 0 ? '#34d399' : '#f87171', fontWeight: 600 }}>
                        {h.marginal_effect_per_call != null ? h.marginal_effect_per_call.toFixed(2) : '—'}
                      </td>
                      <td>
                        <span style={{
                          textTransform: 'capitalize',
                          fontWeight: 700,
                          color: h.recommendation === 'increase' ? '#34d399' : h.recommendation === 'reduce' ? '#f87171' : '#94a3b8',
                        }}>
                          {h.recommendation || 'maintain'}
                        </span>
                      </td>
                      <td>
                        <span className="statusBadge" style={{ background: `${qColor}18`, color: qColor, border: `1px solid ${qColor}40` }}>
                          {h.primary_alert_category}
                        </span>
                      </td>
                      <td>
                        <button
                          className="viewBtn"
                          onClick={() => navigateTo('whatif', { hcp: h.hcp_id, rep: profile.rep_id })}
                        >
                          Simulate
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Layer SHAP Explainability */}
      <ShapExplanation repId={repId} />

      {/* AI Coaching & Action Plan */}
      {coachingData && (
        <section className="panel">
          <div className="panelHead">
            <div>
              <h2><Sparkles size={18} color="var(--blue)" /> AI COACHING RECOMMENDATION & ACTION PLAN</h2>
              <p>Actionable coaching summary generated from Databricks ML pipelines.</p>
            </div>
            <button className="primaryBtn" onClick={() => setShowChatbot(true)}>
              <Bot size={16} /> Open Rep Assistant
            </button>
          </div>

          <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text)', margin: '14px 0 18px', background: 'var(--bg2)', border: '1px solid var(--line)', padding: 16, borderRadius: 8 }}>
            {coachingData.coaching_text || 'Prioritize reallocating effort toward underserved high-marginal impact HCPs while maintaining compliance with key accounts.'}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            <div style={{ background: 'var(--green-bg)', border: '1px solid var(--green-border)', borderRadius: 8, padding: 14 }}>
              <span style={{ fontSize: 11, color: 'var(--green)', fontWeight: 700, textTransform: 'uppercase' }}>Recommended Increases</span>
              <strong style={{ display: 'block', fontSize: 20, color: 'var(--text-heading)', marginTop: 4 }}>
                {coachingData.n_missed_opportunity || 0} HCPs
              </strong>
              <small style={{ color: 'var(--text-muted)' }}>Capture missed treatment lift</small>
            </div>

            <div style={{ background: 'var(--red-bg)', border: '1px solid var(--red-border)', borderRadius: 8, padding: 14 }}>
              <span style={{ fontSize: 11, color: 'var(--red)', fontWeight: 700, textTransform: 'uppercase' }}>Critical Risk Interventions</span>
              <strong style={{ display: 'block', fontSize: 20, color: 'var(--text-heading)', marginTop: 4 }}>
                {coachingData.n_critical_risk || 0} HCPs
              </strong>
              <small style={{ color: 'var(--text-muted)' }}>Stop ineffective call allocation</small>
            </div>

            <div style={{ background: 'var(--amber-bg)', border: '1px solid var(--amber-border)', borderRadius: 8, padding: 14 }}>
              <span style={{ fontSize: 11, color: 'var(--amber)', fontWeight: 700, textTransform: 'uppercase' }}>Misallocated Effort</span>
              <strong style={{ display: 'block', fontSize: 20, color: 'var(--text-heading)', marginTop: 4 }}>
                {coachingData.n_misallocated_effort || 0} HCPs
              </strong>
              <small style={{ color: 'var(--text-muted)' }}>Reduce visits to zero-impact targets</small>
            </div>
          </div>
        </section>
      )}

      {/* Interactive Rep Coaching Chatbot Drawer */}
      {showChatbot && (
        <RepChatbot
          repId={profile.rep_id}
          repName={profile.rep_name}
          onClose={() => setShowChatbot(false)}
        />
      )}
    </div>
  );
}
