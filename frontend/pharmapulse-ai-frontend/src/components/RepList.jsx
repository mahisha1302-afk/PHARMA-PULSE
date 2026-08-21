import React, { useState, useMemo } from 'react';
import { useApi } from '../hooks/useApi';
import { Search, AlertTriangle, ShieldCheck, ArrowUpRight, TrendingUp, TrendingDown, Minus, ArrowUpDown } from 'lucide-react';

export default function RepList({ navigateTo }) {
  const { data: reps, loading, error, refetch } = useApi('/reps');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState('rep_id');
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false); // Default descending for metrics
    }
  };

  const filteredReps = useMemo(() => {
    if (!reps) return [];
    let list = reps.filter((r) => {
      const q = search.toLowerCase();
      return (
        r.rep_id.toLowerCase().includes(q) ||
        (r.rep_name && r.rep_name.toLowerCase().includes(q)) ||
        (r.manager && r.manager.toLowerCase().includes(q)) ||
        (r.territory && r.territory.toLowerCase().includes(q)) ||
        (r.sales_team && r.sales_team.toLowerCase().includes(q)) ||
        (r.diagnosis && r.diagnosis.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA == null) valA = '';
      if (valB == null) valB = '';

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });

    return list;
  }, [reps, search, sortField, sortAsc]);

  if (loading) {
    return (
      <div style={{ padding: '40px 24px', textAlign: 'center', color: '#8da2be' }}>
        Loading sales representative performance data...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px', color: '#f87171' }}>
        <p>Error loading reps: {error.message}</p>
        <button className="ghostBtn" onClick={refetch} style={{ marginTop: 10 }}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Table tools bar */}
      <div style={{ padding: '14px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
        <div className="search">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search rep, manager, territory, diagnosis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div style={{ fontSize: 12, color: '#8da2be' }}>
          Showing <b>{filteredReps.length}</b> of <b>{reps.length}</b> reps
        </div>
      </div>

      <div className="tableScroll">
        <table>
          <thead>
            <tr>
              <th onClick={() => handleSort('rep_id')} style={{ cursor: 'pointer' }}>
                REP <ArrowUpDown size={11} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
              </th>
              <th onClick={() => handleSort('territory')} style={{ cursor: 'pointer' }}>
                TERRITORY
              </th>
              <th onClick={() => handleSort('manager')} style={{ cursor: 'pointer' }}>
                MANAGER
              </th>
              <th onClick={() => handleSort('compliance_pct')} style={{ cursor: 'pointer' }}>
                COMPLIANCE % <ArrowUpDown size={11} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
              </th>
              <th onClick={() => handleSort('rx_growth_pct')} style={{ cursor: 'pointer' }}>
                RX GROWTH % <ArrowUpDown size={11} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
              </th>
              <th>RX TREND</th>
              <th onClick={() => handleSort('hcp_coverage_pct')} style={{ cursor: 'pointer' }}>
                COVERAGE
              </th>
              <th>PRIORITY HCP COV</th>
              <th onClick={() => handleSort('predicted_effectiveness_score')} style={{ cursor: 'pointer' }}>
                AI SCORE
              </th>
              <th>DIAGNOSIS</th>
              <th>PRIORITY</th>
              <th>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {filteredReps.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-muted)' }}>
                  <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-heading)', margin: '0 0 4px 0' }}>
                    {reps?.length === 0 ? "Your team has no assigned reps yet." : `No representatives match "${search}".`}
                  </p>
                  <p style={{ fontSize: 12, margin: 0 }}>
                    {reps?.length === 0 ? "New representative accounts will appear here once assigned to your territory team." : "Try clearing search filters."}
                  </p>
                </td>
              </tr>
            ) : (
              filteredReps.map((r) => {
                const diagClass = (r.diagnosis || 'performing-well').toLowerCase().replace(/\s+/g, '-');
                const prioClass = (r.priority || 'moderate').toLowerCase();
                const rxGrowth = r.rx_growth_pct;
                const isRxPos = rxGrowth > 0;

              return (
                <tr
                  key={r.rep_id}
                  onClick={() => navigateTo('rep', { rep: r.rep_id })}
                  style={{ cursor: 'pointer' }}
                >
                  <td>
                    <div className="repCell">
                      <div className="miniAvatar">
                        {r.rep_id.replace('REP_', '')}
                      </div>
                      <div>
                        <b>{r.rep_id}</b>
                        <small>{r.rep_name || 'Sales Representative'}</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: '#93c5fd' }}>
                      {r.territory || 'TERR_01'}
                    </span>
                  </td>

                  <td>{r.manager || '—'}</td>

                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontWeight: 700,
                        color: (r.compliance_pct || 0) >= 50 ? '#34d399' : '#f87171',
                        minWidth: 44,
                      }}>
                        {r.compliance_pct != null ? `${r.compliance_pct.toFixed(1)}%` : '—'}
                      </span>
                      <div className="progress" style={{ width: 50, marginTop: 0 }}>
                        <i
                          style={{
                            width: `${Math.min(r.compliance_pct || 0, 100)}%`,
                            background: (r.compliance_pct || 0) >= 50 ? '#34d399' : '#f87171',
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  <td>
                    <span style={{ fontWeight: 700, color: isRxPos ? '#34d399' : '#f87171' }}>
                      {rxGrowth != null ? `${isRxPos ? '+' : ''}${rxGrowth.toFixed(1)}%` : '—'}
                    </span>
                    {r.total_rx_growth != null && (
                      <small style={{ display: 'block', color: '#5c708a', fontSize: 10 }}>
                        {r.total_rx_growth > 0 ? '+' : ''}{r.total_rx_growth.toLocaleString()} units
                      </small>
                    )}
                  </td>

                  <td>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11,
                      fontWeight: 600,
                      color: r.rx_trend === 'Improving' ? '#34d399' : r.rx_trend === 'Declining' ? '#f87171' : '#94a3b8',
                    }}>
                      {r.rx_trend === 'Improving' && <TrendingUp size={13} />}
                      {r.rx_trend === 'Declining' && <TrendingDown size={13} />}
                      {r.rx_trend === 'Stable' && <Minus size={13} />}
                      {r.rx_trend || 'Stable'}
                    </span>
                  </td>

                  <td>
                    <span>{r.hcp_coverage_pct != null ? `${r.hcp_coverage_pct.toFixed(0)}%` : '—'}</span>
                    <small style={{ display: 'block', color: '#5c708a', fontSize: 10 }}>
                      {r.total_actual_calls || 0}/{r.total_recommended_calls || 0} calls
                    </small>
                  </td>

                  <td>
                    <span style={{ fontWeight: 600, color: (r.priority_hcp_coverage_pct || 0) >= 60 ? '#34d399' : '#fbbf24' }}>
                      {r.priority_hcp_coverage_pct != null ? `${r.priority_hcp_coverage_pct.toFixed(0)}%` : '—'}
                    </span>
                  </td>

                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ShieldCheck size={14} color="#38bdf8" />
                      <strong style={{ color: '#fff', fontSize: 12 }}>
                        {r.predicted_effectiveness_score != null ? r.predicted_effectiveness_score.toFixed(1) : '—'}
                      </strong>
                    </div>
                  </td>

                  <td>
                    <span className={`statusBadge ${diagClass}`}>
                      {r.diagnosis || 'Performing Well'}
                    </span>
                  </td>

                  <td>
                    <span className={`prioPill ${prioClass}`}>
                      <span className="prioDot" />
                      {r.priority || 'Moderate'}
                    </span>
                  </td>

                  <td>
                    <button
                      className="viewBtn"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateTo('rep', { rep: r.rep_id });
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              );
            }))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
