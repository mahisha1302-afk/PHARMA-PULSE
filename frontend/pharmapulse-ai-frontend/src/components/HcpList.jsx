import React, { useState, useMemo } from 'react';
import { useApi } from '../hooks/useApi';
import { Search, Sliders, ArrowLeft, Filter, RefreshCw, Users, Target } from 'lucide-react';

export default function HcpList({ repId, navigateTo, notify, currentUser }) {
  const isRep = currentUser?.role === 'REP';
  const effectiveInitialRep = isRep ? (currentUser?.rep_id || 'REP_05') : (repId || '');
  const [search, setSearch] = useState('');
  const [selectedRep, setSelectedRep] = useState(effectiveInitialRep);
  const [selectedTerritory, setSelectedTerritory] = useState('');

  const endpoint = selectedRep ? `/hcps?rep_id=${selectedRep}&limit=200` : `/hcps?limit=300`;
  const { data: hcps, loading, error, refetch } = useApi(endpoint);
  const { data: repsList } = useApi('/reps');

  const filteredHcps = useMemo(() => {
    if (!hcps) return [];
    return hcps.filter((h) => {
      const q = search.toLowerCase();
      const matchSearch =
        String(h.hcp_id).includes(q) ||
        (h.first_name && h.first_name.toLowerCase().includes(q)) ||
        (h.last_name && h.last_name.toLowerCase().includes(q)) ||
        (h.specialty && h.specialty.toLowerCase().includes(q)) ||
        (h.territory && h.territory.toLowerCase().includes(q)) ||
        (h.segment && h.segment.toLowerCase().includes(q));

      const matchTerr = !selectedTerritory || h.territory === selectedTerritory;
      return matchSearch && matchTerr;
    });
  }, [hcps, search, selectedTerritory]);

  return (
    <div className="content">
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {repId && (
            <button className="ghostBtn" onClick={() => navigateTo('rep', { rep: repId })}>
              <ArrowLeft size={15} /> {isRep ? 'Back to My Performance' : `Back to Rep ${repId}`}
            </button>
          )}
          <h2 style={{ fontSize: 18, color: '#fff', margin: 0 }}>
            {isRep ? `My HCP Portfolio (${selectedRep})` : 'HCP Portfolio & Responsiveness Lens'}
          </h2>
        </div>

        {!isRep && (
          <div className="filterGroup">
            <span className="filterLabel">Filter Rep:</span>
            <select
              className="filterSelect"
              value={selectedRep}
              onChange={(e) => setSelectedRep(e.target.value)}
            >
              <option value="">{currentUser?.role === 'MANAGER' ? 'All My Reps' : 'All Reps'}</option>
              {repsList?.map((r) => (
                <option key={r.rep_id} value={r.rep_id}>
                  {r.rep_id} ({r.rep_name || 'Rep'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Table Panel */}
      <div className="panel tablePanel">
        <div className="panelHead" style={{ padding: '16px 20px' }}>
          <div>
            <h2 style={{ fontSize: 15 }}>
              <Users size={16} color="#38bdf8" />
              {selectedRep ? `HCPs Assigned to ${selectedRep}` : 'All Portfolio Healthcare Providers'} ({filteredHcps.length})
            </h2>
            <p style={{ fontSize: 12 }}>
              Click "Simulate" on any HCP to run real-time Causal What-If treatment simulations.
            </p>
          </div>

          <div className="search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Search HCP ID, name, specialty..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#8da2be' }}>
            <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }} />
            <p>Loading HCP panel profiles...</p>
          </div>
        ) : error ? (
          <div style={{ padding: 24, color: '#f87171' }}>
            <p>Error: {error.message}</p>
            <button className="ghostBtn" onClick={refetch} style={{ marginTop: 10 }}>Retry</button>
          </div>
        ) : (
          <div className="tableScroll">
            <table>
              <thead>
                <tr>
                  <th>HCP ID</th>
                  <th>PHYSICIAN NAME</th>
                  <th>SPECIALTY</th>
                  <th>SEGMENT</th>
                  <th>TERRITORY</th>
                  <th>PRACTICE TYPE</th>
                  <th>ASSIGNED REP</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredHcps.map((h) => (
                  <tr key={h.hcp_id}>
                    <td><b>HCP {h.hcp_id}</b></td>
                    <td>
                      <span style={{ color: '#fff', fontWeight: 600 }}>
                        Dr. {h.first_name} {h.last_name}
                      </span>
                    </td>
                    <td>{h.specialty || 'Specialist'}</td>
                    <td>
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: 10,
                        fontSize: 11,
                        background: 'rgba(255,255,255,0.06)',
                        color: '#cbd5e1',
                      }}>
                        {h.segment || 'Core'}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--mono)', color: '#93c5fd' }}>
                        {h.territory || '—'}
                      </span>
                    </td>
                    <td>{h.practice_type || 'Private Practice'}</td>
                    <td>
                      <button
                        onClick={() => navigateTo('rep', { rep: h.rep_id })}
                        style={{ color: '#38bdf8', fontWeight: 600, textDecoration: 'underline', padding: 0 }}
                      >
                        {h.rep_id}
                      </button>
                    </td>
                    <td>
                      <button
                        className="viewBtn"
                        onClick={() => navigateTo('whatif', { hcp: h.hcp_id, rep: h.rep_id })}
                      >
                        Simulate
                      </button>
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
