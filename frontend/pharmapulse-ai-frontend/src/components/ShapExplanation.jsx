import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { BrainCircuit, ChevronDown, ChevronUp, Sparkles, TrendingUp, TrendingDown, Calendar } from 'lucide-react';

export default function ShapExplanation({ repId }) {
  const [selectedMonth, setSelectedMonth] = useState('');
  const [showTechnical, setShowTechnical] = useState(false);

  const endpoint = selectedMonth
    ? `/reps/${repId}/shap?month_year=${selectedMonth}`
    : `/reps/${repId}/shap`;

  const { data: shapRes, loading, error } = useApi(endpoint);

  if (loading) {
    return (
      <div className="panel" style={{ marginTop: 20, textAlign: 'center', padding: 30 }}>
        <Sparkles size={20} color="#38bdf8" style={{ animation: 'spin 1.5s linear infinite', marginBottom: 8 }} />
        <p style={{ color: '#8da2be' }}>Computing SHAP feature contributions from XGBoost model...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="panel dangerPanel" style={{ marginTop: 20 }}>
        <p style={{ color: '#f87171' }}>Failed to load SHAP explainability data: {error.message}</p>
      </div>
    );
  }

  if (!shapRes || !shapRes.features || shapRes.features.length === 0) {
    return null;
  }

  const { month_year, predicted_score, business_explanation, key_drivers, features, available_months } = shapRes;

  return (
    <div className="panel" style={{ marginTop: 20 }}>
      {/* Header with Period Selector */}
      <div className="panelHead" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 16 }}>
        <div>
          <h2>
            <BrainCircuit size={18} color="var(--blue)" /> AI Effectiveness Explanation (SHAP)
          </h2>
          <p>
            Grounded feature attribution explaining the predicted effectiveness score of{' '}
            <strong style={{ color: 'var(--text-heading)' }}>{predicted_score != null ? predicted_score.toFixed(2) : '—'}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Calendar size={14} color="var(--text-muted)" />
          <select
            className="filterSelect"
            value={selectedMonth || month_year}
            onChange={(e) => setSelectedMonth(e.target.value)}
          >
            {available_months.map((m) => (
              <option key={m} value={m}>
                {m} {m === available_months[0] ? '(Latest)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Layer 1: Plain-English Business Explanation */}
      <div
        style={{
          background: 'var(--blue-bg)',
          border: '1px solid var(--blue-border)',
          borderRadius: 10,
          padding: '16px 20px',
          margin: '16px 0 20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Sparkles size={16} color="var(--blue)" />
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--blue)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Executive Business Verdict
          </span>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
          {business_explanation}
        </div>

        {key_drivers && key_drivers.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center', fontWeight: 600 }}>Top Influences:</span>
            {key_drivers.map((d, i) => (
              <span
                key={i}
                style={{
                  background: 'var(--bg2)',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  padding: '2px 10px',
                  fontSize: 11,
                  color: 'var(--text)',
                  fontFamily: 'var(--font)',
                }}
              >
                {d}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Layer 2: Technical SHAP Feature Attribution */}
      <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
        <button
          onClick={() => setShowTechnical(!showTechnical)}
          className="ghostBtn"
          style={{ width: '100%', justifyContent: 'space-between' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            {showTechnical ? 'Hide Technical SHAP Feature Breakdown' : 'View Technical SHAP Explanation & Weights'}
          </span>
          {showTechnical ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showTechnical && (
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginBottom: 10, padding: '0 4px' }}>
              <span>Feature Signal</span>
              <span>Directional Impact (SHAP Value)</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {features.map((s, i) => {
                const maxVal = Math.max(...features.map((f) => Math.abs(f.shap_value || 0))) || 1;
                const pct = Math.min((Math.abs(s.shap_value) / maxVal) * 100, 100);

                return (
                  <div key={i} className="shapRow">
                    <div className="shapLabel">
                      <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{s.feature_label}</span>
                      <small style={{ display: 'block', color: 'var(--text-dim)', fontSize: 10 }}>{s.feature_name}</small>
                    </div>

                    <div className="shapBarTrack">
                      <div
                        className={`shapBarFill ${s.direction}`}
                        style={{
                          width: `${Math.max(pct, 4)}%`,
                          marginLeft: s.direction === 'positive' ? '0' : 'auto',
                        }}
                      />
                    </div>

                    <div className={`shapValue ${s.direction}`}>
                      {s.shap_value > 0 ? '+' : ''}
                      {s.shap_value.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 11, color: 'var(--text-dim)' }}>
              <span>Base Value: {(shapRes.base_value || 0).toFixed(2)}</span>
              <span>Green = Positive Lift Driver | Red = Headwind / Drag</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
