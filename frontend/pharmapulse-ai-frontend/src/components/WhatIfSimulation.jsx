import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import fetchWithAuth from '../api/client';
import { ArrowLeft, Target, TrendingUp, AlertTriangle, Sparkles, Sliders, Activity, CheckCircle2 } from 'lucide-react';

export default function WhatIfSimulation({ hcpId, repId, navigateTo, notify }) {
  const { data: whatIfData, loading, error, refetch } = useApi(`/hcps/${hcpId}/what-if`);
  const { data: hcpDetail } = useApi(`/hcps/${hcpId}`);

  const [customCalls, setCustomCalls] = useState(3);
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  if (loading) {
    return (
      <div className="content" style={{ textAlign: 'center', paddingTop: 80, color: '#8da2be' }}>
        <Sparkles size={24} color="#38bdf8" style={{ animation: 'spin 1.2s linear infinite', marginBottom: 12 }} />
        <p>Loading causal treatment scenarios for HCP {hcpId}...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="content">
        <div className="panel dangerPanel" style={{ padding: 24 }}>
          <AlertTriangle size={24} color="#f87171" />
          <h2 style={{ color: '#f87171', marginTop: 8 }}>Error Loading Scenarios</h2>
          <p style={{ color: '#8da2be', marginTop: 4 }}>{error.message}</p>
          <button className="primaryBtn" onClick={refetch} style={{ marginTop: 14 }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const baseline = whatIfData && whatIfData.length > 0 ? whatIfData[0] : null;
  if (!baseline) {
    return (
      <div className="content">
        <button className="ghostBtn" onClick={() => navigateTo('rep', { rep: repId })}>
          <ArrowLeft size={15} /> Back
        </button>
        <div className="panel" style={{ marginTop: 20 }}>
          No what-if causal data available for HCP {hcpId}.
        </div>
      </div>
    );
  }

  const profile = hcpDetail?.profile;
  const currentCalls = baseline.current_calls ?? 0;
  const currentRx = baseline.current_rx ?? 0;
  const marginalEffect = baseline.marginal_effect_per_call ?? 0;

  const handleSimulate = async () => {
    setSimLoading(true);
    try {
      const res = await fetchWithAuth(`/hcps/${hcpId}/what-if/simulate`, {
        method: 'POST',
        body: JSON.stringify({ custom_calls: customCalls }),
      });
      setSimResult(res);
      notify && notify(`Simulated ${customCalls} calls for HCP ${hcpId}`);
    } catch (err) {
      alert(`Simulation failed: ${err.message}`);
    } finally {
      setSimLoading(false);
    }
  };

  const simulatedRx = simResult ? simResult.estimated_rx : currentRx + marginalEffect * (customCalls - currentCalls);
  const rxDelta = simulatedRx - currentRx;

  return (
    <div className="content">
      {/* Top back actions */}
      <div style={{ display: 'flex', gap: 10 }}>
        {repId && (
          <button className="ghostBtn" onClick={() => navigateTo('rep', { rep: repId })}>
            <ArrowLeft size={15} /> Back to Rep {repId}
          </button>
        )}
        <button className="ghostBtn" onClick={() => navigateTo('hcps', { rep: repId })}>
          View All HCPs
        </button>
      </div>

      {/* Hero Banner */}
      <div className="repHero">
        <div>
          <span className="statusBadge on-track" style={{ marginBottom: 6 }}>
            Causal Forest Treatment Simulator
          </span>
          <h1>HCP {hcpId} {profile ? `— Dr. ${profile.first_name} ${profile.last_name}` : ''}</h1>
          <p>
            {profile?.specialty || 'Physician'} · Territory: {profile?.territory || baseline.territory} · Assigned to {profile?.rep_id || repId}
          </p>
        </div>
      </div>

      {/* Baseline & Interactive Simulation Grid */}
      <div className="grid2">
        {/* Baseline State Card */}
        <div className="panel">
          <div className="panelHead">
            <div>
              <h2><Target size={18} color="var(--blue)" /> CURRENT BASELINE STATE</h2>
              <p>Actual observational data from Gold layer</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 10 }}>
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', padding: '14px 18px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Current Call Volume:</span>
              <strong style={{ fontSize: 18, color: 'var(--text-heading)' }}>{currentCalls} calls / month</strong>
            </div>

            <div style={{ background: 'var(--bg2)', border: '1px solid var(--line)', padding: '14px 18px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Current Prescription Volume:</span>
              <strong style={{ fontSize: 18, color: 'var(--blue)' }}>{currentRx.toFixed(1)} Rx units</strong>
            </div>

            <div style={{ background: 'var(--green-bg)', border: '1px solid var(--green-border)', padding: '14px 18px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--green)', fontSize: 13, fontWeight: 600 }}>Marginal Treatment Effect (Causal):</span>
              <strong style={{ fontSize: 18, color: 'var(--green)' }}>
                {marginalEffect > 0 ? '+' : ''}{marginalEffect.toFixed(3)} Rx / call
              </strong>
            </div>
          </div>

          {/* Precomputed What-If Scenarios table */}
          <div style={{ marginTop: 24 }}>
            <h4 style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 10, letterSpacing: '0.05em' }}>
              Pre-computed ML Scenarios:
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {whatIfData.slice(0, 4).map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    background: 'var(--bg2)',
                    border: '1px solid var(--line)',
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                >
                  <span style={{ color: 'var(--text)' }}>{s.scenario_label || `${s.scenario_calls} Calls Scenario`}</span>
                  <span style={{ color: (s.estimated_rx_change || 0) >= 0 ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                    {s.estimated_rx_outcome != null ? `${s.estimated_rx_outcome.toFixed(1)} Rx (${s.estimated_rx_change > 0 ? '+' : ''}${s.estimated_rx_change?.toFixed(1)})` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Simulator Slider */}
        <div className="panel">
          <div className="panelHead">
            <div>
              <h2><Sliders size={18} color="var(--blue)" /> INTERACTIVE CALL FREQUENCY SLIDER</h2>
              <p>Simulate proposed calls to observe real-time causal prescription outcome</p>
            </div>
          </div>

          <div style={{ padding: '16px 0' }}>
            <label style={{ display: 'block', marginBottom: 12, fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>
              Adjust Call Allocation: <strong style={{ color: 'var(--blue)', fontSize: 18, marginLeft: 8 }}>{customCalls} calls</strong>
            </label>

            <input
              type="range"
              min="0"
              max="15"
              step="1"
              value={customCalls}
              onChange={(e) => setCustomCalls(parseInt(e.target.value))}
              style={{
                width: '100%',
                height: 8,
                borderRadius: 4,
                accentColor: 'var(--blue)',
                cursor: 'pointer',
                marginBottom: 10,
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 20 }}>
              <span>0 (Drop)</span>
              <span>Baseline ({currentCalls})</span>
              <span>15 (Max Intensive)</span>
            </div>

            <button
              className="primaryBtn"
              style={{ width: '100%', height: 42, justifyContent: 'center', fontSize: 13 }}
              onClick={handleSimulate}
              disabled={simLoading}
            >
              <TrendingUp size={16} /> {simLoading ? 'Running Causal Simulation...' : 'Calculate Live Estimated Rx Outcome'}
            </button>
          </div>

          {/* Simulation Outcome Card */}
          <div
            style={{
              marginTop: 18,
              padding: 20,
              background: 'var(--bg2)',
              borderRadius: 10,
              border: '1px solid var(--line)',
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Projected Outcome ({customCalls} Calls):
            </span>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
              <div>
                <small style={{ color: 'var(--text-muted)', display: 'block', fontSize: 11 }}>Estimated Total Rx</small>
                <strong style={{ fontSize: 26, color: 'var(--text-heading)', letterSpacing: '-0.02em' }}>
                  {simulatedRx.toFixed(1)} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-muted)' }}>units</span>
                </strong>
              </div>

              <div style={{ textAlign: 'right' }}>
                <small style={{ color: 'var(--text-muted)', display: 'block', fontSize: 11 }}>Expected Rx Lift</small>
                <strong style={{ fontSize: 22, color: rxDelta >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {rxDelta > 0 ? '+' : ''}{rxDelta.toFixed(1)} units
                </strong>
              </div>
            </div>

            <div style={{ marginTop: 14, padding: '10px 12px', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 6, fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} color="var(--blue)" />
              Formula: <code style={{ color: 'var(--text-heading)' }}>estimated_rx = current_rx + (marginal_effect * (custom_calls - current_calls))</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
