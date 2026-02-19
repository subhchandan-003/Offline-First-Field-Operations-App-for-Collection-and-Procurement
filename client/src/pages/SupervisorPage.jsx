import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { getAllLotsLocal } from '../db/indexedDB';
import {
  Shield, CheckCircle, XCircle, AlertTriangle, BarChart2,
  Users, Scale, Droplets, TrendingUp, BookOpen
} from 'lucide-react';

export default function SupervisorPage() {
  const { selectedCenter, user, addToast } = useApp();
  const [lots, setLots] = useState([]);
  const [dailyChecklist, setDailyChecklist] = useState([
    { id: 1, label: 'Reviewed all hold-recommended lots', done: false },
    { id: 2, label: 'Verified rate card is current', done: false },
    { id: 3, label: 'Confirmed operator attendance', done: false },
    { id: 4, label: 'Spot-checked 3 random receipts', done: false },
    { id: 5, label: 'Reviewed moisture outliers', done: false },
    { id: 6, label: 'End-of-day sync completed', done: false }
  ]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const allLots = await getAllLotsLocal();
    const today = new Date().toDateString();
    const todayLots = allLots.filter(l => new Date(l.createdAt).toDateString() === today);
    setLots(todayLots);
  };

  const toggleChecklist = (id) => {
    setDailyChecklist(prev => prev.map(item => item.id === id ? { ...item, done: !item.done } : item));
  };

  const completedChecklist = dailyChecklist.filter(c => c.done).length;
  const totalWeight = lots.reduce((s, l) => s + (l.weight || 0), 0);
  const holdLots = lots.filter(l => l.holdRecommended);
  const avgMoisture = lots.length > 0
    ? (lots.reduce((s, l) => s + (l.moisture || 0), 0) / lots.length).toFixed(1)
    : 0;

  const gradeBreakdown = {};
  lots.forEach(l => { gradeBreakdown[l.grade || 'ungraded'] = (gradeBreakdown[l.grade || 'ungraded'] || 0) + 1; });

  return (
    <div className="page">
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20,
        padding: '14px 16px', background: 'var(--primary-gradient)',
        borderRadius: 'var(--radius-lg)', color: '#fff',
      }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          background: 'rgba(255,255,255,0.2)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Shield size={20} color="#fff" />
        </div>
        <div>
          <h1 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>Supervisor Dashboard</h1>
          <div style={{ fontSize: 12, opacity: 0.8 }}>{selectedCenter?.name || 'Center'}</div>
        </div>
      </div>

      {/* Daily Summary */}
      <div className="section">
        <div className="section-title">Today's Summary</div>
        <div className="scorecard">
          <div className="scorecard-item">
            <div className="scorecard-value">{lots.length}</div>
            <div className="scorecard-label">Lots</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{(totalWeight / 1000).toFixed(1)}</div>
            <div className="scorecard-label">Tonnes</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{holdLots.length}</div>
            <div className="scorecard-label">Holds</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{avgMoisture}%</div>
            <div className="scorecard-label">Avg Moisture</div>
          </div>
        </div>
      </div>

      {/* Grade Breakdown */}
      <div className="section">
        <div className="section-title">Grade Distribution</div>
        <div className="card">
          {Object.keys(gradeBreakdown).length > 0 ? (
            Object.entries(gradeBreakdown).map(([grade, count]) => {
              const pct = lots.length > 0 ? Math.round((count / lots.length) * 100) : 0;
              const colors = { A: 'var(--success)', B: '#0284c7', C: 'var(--warning)', D: 'var(--danger)', ungraded: 'var(--gray-400)' };
              return (
                <div key={grade} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, fontSize: 13, textTransform: 'capitalize' }}>
                      {grade === 'ungraded' ? 'Ungraded' : `Grade ${grade}`}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--gray-500)' }}>{count} ({pct}%)</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--gray-100)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: colors[grade] || 'var(--primary)', transition: 'width 0.5s var(--ease-out)' }} />
                  </div>
                </div>
              );
            })
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--gray-400)', padding: 16 }}>No lots today</div>
          )}
        </div>
      </div>

      {/* Hold / Exception Review */}
      <div className="section">
        <div className="section-title">
          <AlertTriangle size={14} color="var(--warning)" /> Exceptions ({holdLots.length})
        </div>
        {holdLots.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)' }}>
            <CheckCircle size={20} color="var(--success)" />
            <div className="form-help mt-8">No holds today</div>
          </div>
        ) : (
          <div className="sync-list">
            {holdLots.map(lot => (
              <div key={lot.lotId} className="sync-item">
                <div className="sync-item-icon" style={{ color: 'var(--warning)' }}>
                  <AlertTriangle size={16} />
                </div>
                <div className="sync-item-content">
                  <div className="sync-item-title" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{lot.lotId}</div>
                  <div className="sync-item-detail">{lot.farmerName} — {lot.holdReasonCode?.replace('_', ' ')}</div>
                </div>
                <span className="status-chip hold">Hold</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily Close Checklist */}
      <div className="section">
        <div className="section-title">Daily Close Checklist ({completedChecklist}/{dailyChecklist.length})</div>
        <div className="card">
          {dailyChecklist.map(item => (
            <div
              key={item.id}
              className={`checklist-item ${item.done ? 'passed' : ''}`}
              onClick={() => toggleChecklist(item.id)}
              style={{ cursor: 'pointer' }}
            >
              <div className="checklist-icon">
                {item.done ? <CheckCircle size={16} /> : <XCircle size={16} />}
              </div>
              <div className="checklist-label">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Micro-learning Tips */}
      <div className="section">
        <div className="section-title"><BookOpen size={14} /> Tips</div>
        <div className="card" style={{
          background: 'linear-gradient(135deg, var(--primary-light), #f0fdfa)',
          border: '1px solid rgba(15,118,110,0.12)', padding: '16px',
        }}>
          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 14, color: 'var(--primary-dark)' }}>💡 Moisture Reading Tip</div>
          <div style={{ fontSize: 13, color: 'var(--gray-600)', lineHeight: 1.6 }}>
            Always allow the moisture meter to stabilize for 10 seconds before recording the reading.
            Take readings from 3 different bags and use the average for more accurate results.
          </div>
        </div>
      </div>
    </div>
  );
}
