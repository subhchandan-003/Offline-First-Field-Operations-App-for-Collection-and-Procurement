import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  Plus, Package, Scale, AlertTriangle, RefreshCw, Clock,
  Building2, TrendingUp, CloudOff
} from 'lucide-react';
import { getAllLotsLocal, getOutboxCount, getSyncState } from '../db/indexedDB';
import syncService from '../services/syncService';

export default function HomePage() {
  const navigate = useNavigate();
  const { selectedCenter, selectedShift, isOnline, addToast, setPendingSyncCount, setLastSyncAt } = useApp();
  const [metrics, setMetrics] = useState({ totalLots: 0, totalWeight: 0, holds: 0, pending: 0 });
  const [syncing, setSyncing] = useState(false);
  const [localLastSync, setLocalLastSync] = useState(null);

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 10000);
    return () => clearInterval(interval);
  }, []);

  const loadMetrics = async () => {
    const lots = await getAllLotsLocal();
    const today = new Date().toISOString().split('T')[0];
    const todayLots = lots.filter(l => l.createdAt?.startsWith(today));

    setMetrics({
      totalLots: todayLots.length,
      totalWeight: todayLots.reduce((s, l) => s + (l.weight || 0), 0),
      holds: todayLots.filter(l => l.holdRecommended).length,
      pending: todayLots.filter(l => l.syncStatus !== 'synced').length
    });

    const outboxCount = await getOutboxCount();
    setPendingSyncCount(outboxCount);

    const syncState = await getSyncState();
    if (syncState?.lastSuccessfulSyncAt) {
      setLocalLastSync(syncState.lastSuccessfulSyncAt);
      setLastSyncAt(syncState.lastSuccessfulSyncAt);
    }
  };

  const handleSync = async () => {
    if (!isOnline) {
      addToast('No internet connection', 'warning');
      return;
    }
    setSyncing(true);
    try {
      const result = await syncService.sync();
      if (result.success) {
        addToast(`Synced: ${result.uploaded} events uploaded, ${result.serverUpdates} updates received`, 'success');
      } else {
        addToast(`Sync issue: ${result.reason}`, 'warning');
      }
      await loadMetrics();
    } catch (err) {
      addToast('Sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const formatTime = (iso) => {
    if (!iso) return 'Never';
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="page">
      {/* Welcome & Center Strip */}
      <div className="card" style={{
        background: 'var(--primary-gradient)', color: '#fff',
        padding: '20px 18px', borderRadius: 'var(--radius-lg)',
        marginBottom: 20,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 2 }}>Today's Session</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>
              {selectedCenter?.name || 'Center'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 13, opacity: 0.85 }}>
              <Building2 size={13} />
              {selectedCenter?.code || '—'} · {selectedShift || 'Shift'}
            </div>
          </div>
          <div style={{
            background: 'rgba(255,255,255,0.2)', borderRadius: 'var(--radius-md)',
            padding: '8px 12px', backdropFilter: 'blur(8px)', textAlign: 'center',
          }}>
            <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{metrics.totalLots}</div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 2 }}>Lots</div>
          </div>
        </div>
      </div>

      {/* Today's Metrics */}
      <div className="section">
        <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={15} color="var(--primary)" />
          Today's Activity
        </div>
        <div className="metric-grid">
          <div className="metric-card highlight" onClick={() => navigate('/lots')} style={{ cursor: 'pointer' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-sm)',
              background: 'var(--primary-light)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', marginBottom: 8,
            }}>
              <Package size={18} color="var(--primary)" />
            </div>
            <div className="card-value">{metrics.totalLots}</div>
            <div className="card-label">Lots Recorded</div>
          </div>
          <div className="metric-card" onClick={() => navigate('/lots')} style={{ cursor: 'pointer' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-sm)',
              background: '#f0f9ff', display: 'flex',
              alignItems: 'center', justifyContent: 'center', marginBottom: 8,
            }}>
              <Scale size={18} color="#0284c7" />
            </div>
            <div className="card-value">{metrics.totalWeight.toLocaleString()}</div>
            <div className="card-label">Total Qty (kg)</div>
          </div>
          <div className={`metric-card ${metrics.holds > 0 ? 'warn' : ''}`} onClick={() => navigate('/lots?status=hold_recommended')} style={{ cursor: 'pointer' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-sm)',
              background: metrics.holds > 0 ? '#fef3c7' : 'var(--gray-100)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', marginBottom: 8,
            }}>
              <AlertTriangle size={18} color={metrics.holds > 0 ? 'var(--warning)' : 'var(--gray-500)'} />
            </div>
            <div className="card-value">{metrics.holds}</div>
            <div className="card-label">Holds</div>
          </div>
          <div className="metric-card" onClick={() => navigate('/sync')} style={{ cursor: 'pointer' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--radius-sm)',
              background: metrics.pending > 0 ? '#fef3c7' : 'var(--gray-100)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', marginBottom: 8,
            }}>
              <RefreshCw size={18} color={metrics.pending > 0 ? 'var(--warning)' : 'var(--gray-500)'} />
            </div>
            <div className="card-value">{metrics.pending}</div>
            <div className="card-label">Pending Sync</div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {metrics.holds > 0 && (
        <div className="alert warning">
          <AlertTriangle size={16} />
          <span><strong>{metrics.holds}</strong> lot(s) have hold recommendations. Review quality data.</span>
        </div>
      )}

      {metrics.pending > 0 && !isOnline && (
        <div className="alert info">
          <CloudOff size={16} />
          <span><strong>{metrics.pending}</strong> lot(s) pending sync. Will upload when connected.</span>
        </div>
      )}

      {/* Sync Status Card */}
      <div className="card" style={{ padding: '14px 16px' }}>
        <div className="flex-between">
          <div>
            <div className="card-title" style={{ fontSize: 14, fontWeight: 600 }}>Sync Status</div>
            <div className="form-help" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: 12 }}>
              <Clock size={11} />
              Last sync: {formatTime(localLastSync)}
            </div>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSync}
            disabled={syncing || !isOnline}
            style={{ fontSize: 13, padding: '6px 14px' }}
          >
            <RefreshCw size={14} className={syncing ? 'spinning' : ''} />
            {syncing ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
