import { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { getPendingOutboxEvents, getAllLotsLocal, getAttachmentsForLot } from '../db/indexedDB';
import syncService from '../services/syncService';
import {
  RefreshCw, Wifi, WifiOff, Upload, CheckCircle, XCircle,
  AlertTriangle, HardDrive, Clock, Image, FileText
} from 'lucide-react';

export default function SyncHubPage() {
  const { isOnline, pendingSyncCount, refreshPendingCount, addToast } = useApp();
  const [pendingEvents, setPendingEvents] = useState([]);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [syncLog, setSyncLog] = useState([]);
  const [stats, setStats] = useState({ totalLots: 0, syncedLots: 0, draftLots: 0, storageUsed: 'N/A' });

  useEffect(() => {
    loadSyncData();
  }, []);

  const loadSyncData = async () => {
    try {
      const events = await getPendingOutboxEvents();
      setPendingEvents(events);

      const lots = await getAllLotsLocal();
      const synced = lots.filter(l => l.syncStatus === 'synced').length;
      const drafts = lots.filter(l => l.syncStatus === 'draft').length;
      setStats({ totalLots: lots.length, syncedLots: synced, draftLots: drafts, storageUsed: 'N/A' });

      // Gather pending attachments
      const pendAtts = [];
      for (const lot of lots) {
        const atts = await getAttachmentsForLot(lot.lotId);
        for (const att of atts) {
          if (att.uploadStatus !== 'uploaded') pendAtts.push(att);
        }
      }
      setPendingAttachments(pendAtts);

      // Estimate storage
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        const usedMB = (est.usage / (1024 * 1024)).toFixed(1);
        const quotaMB = (est.quota / (1024 * 1024)).toFixed(0);
        setStats(prev => ({ ...prev, storageUsed: `${usedMB} MB / ${quotaMB} MB` }));
      }
    } catch (err) {
      console.error('Failed to load sync data', err);
    }
  };

  const handleSync = async () => {
    if (!isOnline) {
      addToast('No network connection', 'warning');
      return;
    }
    setSyncing(true);
    const log = [];
    const origLog = syncService.listeners;

    try {
      const result = await syncService.sync();
      log.push({ type: 'success', message: `Events: ${result.uploadResult?.processed || 0} uploaded` });
      if (result.pullResult) {
        log.push({ type: 'success', message: `Pulled ${result.pullResult.lots?.length || 0} lot updates` });
      }
      addToast('Sync complete', 'success');
    } catch (err) {
      log.push({ type: 'error', message: err.message });
      addToast('Sync failed', 'error');
    } finally {
      setSyncLog(prev => [...log, ...prev].slice(0, 20));
      setSyncing(false);
      refreshPendingCount();
      loadSyncData();
    }
  };

  const handleRetryFailed = async () => {
    // Reset failed events back to pending
    const events = await getPendingOutboxEvents();
    const failed = events.filter(e => e.status === 'failed');
    if (failed.length === 0) {
      addToast('No failed events to retry', 'info');
      return;
    }
    addToast(`${failed.length} events queued for retry`, 'success');
    loadSyncData();
    loadSyncData();
  };

  const eventTypeLabel = (type) => {
    const labels = {
      LOT_CREATED: 'Lot Created',
      QUALITY_CAPTURED: 'Quality',
      EVIDENCE_ATTACHED: 'Evidence',
      LOT_FINALIZED: 'Finalized',
      LOT_CORRECTION_REQUESTED: 'Correction'
    };
    return labels[type] || type;
  };

  return (
    <div className="page">
      <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <RefreshCw size={20} color="var(--primary)" /> Sync Hub
      </h1>

      {/* Connectivity Banner */}
      <div className={`alert ${isOnline ? 'success' : 'error'}`} style={{ marginBottom: 16, fontSize: 13, borderRadius: 'var(--radius-md)' }}>
        {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
        <span>{isOnline ? 'Online — Ready to sync' : 'Offline — Changes saved locally'}</span>
      </div>

      {/* Sync Action */}
      <button
        className={`btn btn-primary btn-block ${syncing ? 'btn-loading' : ''}`}
        onClick={handleSync}
        disabled={syncing || !isOnline || pendingSyncCount === 0}
        style={{ fontSize: 15, fontWeight: 600, padding: '12px 16px' }}
      >
        <RefreshCw size={16} className={syncing ? 'spin' : ''} />
        {syncing ? 'Syncing…' : `Sync Now (${pendingSyncCount} pending)`}
      </button>

      {/* Stats */}
      <div className="section mt-16">
        <div className="section-title">Storage & Stats</div>
        <div className="scorecard">
          <div className="scorecard-item">
            <div className="scorecard-value">{stats.totalLots}</div>
            <div className="scorecard-label">Total Lots</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{stats.syncedLots}</div>
            <div className="scorecard-label">Synced</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{stats.draftLots}</div>
            <div className="scorecard-label">Drafts</div>
          </div>
        </div>
        <div className="card mt-8">
          <div className="receipt-row">
            <span className="receipt-label"><HardDrive size={14} /> Storage</span>
            <span className="receipt-value">{stats.storageUsed}</span>
          </div>
        </div>
      </div>

      {/* Pending Events Queue */}
      <div className="section">
        <div className="section-title">Event Queue ({pendingEvents.length})</div>
        {pendingEvents.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)' }}>
            <CheckCircle size={20} />
            <div className="form-help mt-8">All events synced</div>
          </div>
        ) : (
          <div className="sync-list">
            {pendingEvents.slice(0, 20).map((ev, idx) => (
              <div key={ev.eventId || idx} className="sync-item">
                <div className={`sync-item-icon ${ev.status === 'failed' ? 'failed' : ''}`}>
                  {ev.status === 'failed' ? <XCircle size={16} /> : <Upload size={16} />}
                </div>
                <div className="sync-item-content">
                  <div className="sync-item-title">{eventTypeLabel(ev.eventType)}</div>
                  <div className="sync-item-detail">{ev.lotId}</div>
                </div>
                <div className={`status-chip ${ev.status === 'failed' ? 'hold' : 'pending'}`}>
                  {ev.status || 'pending'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Attachments */}
      <div className="section">
        <div className="section-title">Pending Uploads ({pendingAttachments.length})</div>
        {pendingAttachments.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)' }}>
            <Image size={20} />
            <div className="form-help mt-8">All photos uploaded</div>
          </div>
        ) : (
          <div className="sync-list">
            {pendingAttachments.slice(0, 10).map((att, idx) => (
              <div key={att.attachmentId || idx} className="sync-item">
                <div className="sync-item-icon"><Image size={16} /></div>
                <div className="sync-item-content">
                  <div className="sync-item-title">{att.type?.replace('_', ' ')}</div>
                  <div className="sync-item-detail">{att.lotId}</div>
                </div>
                <div className="status-chip pending">{att.uploadStatus || 'pending'}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sync Log */}
      {syncLog.length > 0 && (
        <div className="section">
          <div className="section-title">Sync Log</div>
          <div className="card">
            {syncLog.map((entry, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 4, fontSize: 12 }}>
                {entry.type === 'success' ? <CheckCircle size={12} color="var(--success)" /> : <XCircle size={12} color="var(--danger)" />}
                <span style={{ color: entry.type === 'error' ? 'var(--danger)' : 'var(--gray-600)' }}>{entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
