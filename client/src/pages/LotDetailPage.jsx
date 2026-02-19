import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getLotLocal, getAttachmentsForLot } from '../db/indexedDB';
import { useApp } from '../context/AppContext';
import {
  ChevronLeft, Scale, Droplets, Package, CheckCircle, XCircle,
  Clock, Camera, AlertTriangle, Edit, FileText, ArrowLeft
} from 'lucide-react';

export default function LotDetailPage() {
  const { lotId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useApp();
  const [lot, setLot] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLot();
  }, [lotId]);

  const loadLot = async () => {
    try {
      const lotData = await getLotLocal(lotId);
      if (lotData) {
        setLot(lotData);
        const atts = await getAttachmentsForLot(lotId);
        setAttachments(atts);
      }
    } catch (err) {
      addToast('Failed to load lot', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-overlay"><div className="spinner" /><span>Loading...</span></div>;
  if (!lot) return <div className="empty-state"><p>Lot not found</p><button className="btn btn-primary btn-sm" onClick={() => navigate('/lots')}>Back to Lots</button></div>;

  const getStatusChipClass = () => {
    if (lot.holdRecommended) return 'hold';
    if (lot.syncStatus === 'synced') return 'synced';
    if (lot.syncStatus === 'queued') return 'pending';
    return 'created';
  };

  const getStatusLabel = () => {
    if (lot.holdRecommended) return 'Hold Recommended';
    if (lot.syncStatus === 'synced') return 'Synced';
    if (lot.syncStatus === 'queued') return 'Pending Sync';
    return lot.status?.replace('_', ' ') || 'Created';
  };

  const formatDate = (iso) => {
    if (!iso) return 'N/A';
    return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  };

  return (
    <div className="page">
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20,
        padding: '14px 16px', background: 'var(--surface-card)',
        borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-100)',
      }}>
        <button className="btn btn-ghost" onClick={() => navigate('/lots')} style={{ padding: 4, borderRadius: 'var(--radius-full)' }}>
          <ArrowLeft size={20} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--primary-dark)', margin: 0 }}>{lot.lotId}</h1>
          <div className="form-help" style={{ marginTop: 2, fontSize: 12 }}>{lot.farmerName || lot.farmerId}</div>
        </div>
        <span className={`status-chip ${getStatusChipClass()}`} style={{ fontSize: 11 }}>{getStatusLabel()}</span>
      </div>

      {/* Summary Scorecard */}
      <div className="section">
        <div className="section-title">Summary</div>
        <div className="scorecard">
          <div className="scorecard-item">
            <div className="scorecard-value">{lot.weight}</div>
            <div className="scorecard-label">Weight (kg)</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{lot.numberOfBags}</div>
            <div className="scorecard-label">Bags</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">{lot.grade === 'ungraded' ? '—' : lot.grade}</div>
            <div className="scorecard-label">Grade</div>
          </div>
          <div className="scorecard-item">
            <div className="scorecard-value">₹{lot.totalValue?.toLocaleString() || '—'}</div>
            <div className="scorecard-label">Total Value</div>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="section">
        <div className="section-title">Details</div>
        <div className="card">
          <div className="receipt-row"><span className="receipt-label">SKU</span><span className="receipt-value">{lot.skuName || 'N/A'}</span></div>
          <div className="receipt-row"><span className="receipt-label">Type</span><span className="receipt-value">{lot.intakeType}</span></div>
          <div className="receipt-row"><span className="receipt-label">Shift</span><span className="receipt-value">{lot.shift || 'N/A'}</span></div>
          <div className="receipt-row"><span className="receipt-label">Rate</span><span className="receipt-value">₹{lot.ratePerUnit?.toLocaleString() || 'N/A'}/unit</span></div>
          <div className="receipt-row"><span className="receipt-label">Receipt #</span><span className="receipt-value" style={{ fontFamily: 'var(--font-mono)' }}>{lot.receiptNumber || 'N/A'}</span></div>
          <div className="receipt-row"><span className="receipt-label">Center</span><span className="receipt-value">{lot.centerCode || 'N/A'}</span></div>
        </div>
      </div>

      {/* Quality Scorecard */}
      <div className="section">
        <div className="section-title">Quality</div>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Droplets size={18} color={lot.moistureInRange ? 'var(--success)' : 'var(--danger)'} />
            <span style={{ fontSize: 20, fontWeight: 700 }}>{lot.moisture}%</span>
            <span className={`status-chip ${lot.moistureInRange ? 'synced' : 'hold'}`}>
              {lot.moistureInRange ? 'In Range' : 'Out of Range'}
            </span>
          </div>

          {lot.checklistResults?.map((item, idx) => (
            <div key={idx} className={`checklist-item ${item.answer === true ? 'passed' : item.answer === false ? 'failed' : ''}`} style={{ cursor: 'default' }}>
              <div className="checklist-icon">
                {item.answer === true ? <CheckCircle size={16} /> : item.answer === false ? <XCircle size={16} /> : <Package size={16} />}
              </div>
              <div className="checklist-label">{item.label || item.item}</div>
            </div>
          ))}

          {lot.holdRecommended && (
            <div className="alert error mt-8">
              <AlertTriangle size={16} />
              <div>
                <strong>Hold Recommended</strong>
                {lot.holdReasonCode && <div style={{ fontSize: 12 }}>Reason: {lot.holdReasonCode.replace('_', ' ')}</div>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Evidence Gallery */}
      <div className="section">
        <div className="section-title">Evidence</div>
        {attachments.length > 0 ? (
          <div className="evidence-gallery">
            {attachments.map(att => (
              <div key={att.attachmentId} className="evidence-thumb">
                {att.dataUrl ? (
                  <img src={att.dataUrl} alt={att.type} />
                ) : (
                  <Camera size={24} color="var(--gray-400)" />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', color: 'var(--gray-400)' }}>
            <Camera size={24} />
            <div className="form-help mt-8">No photos attached</div>
          </div>
        )}
      </div>

      {/* Audit Timeline */}
      <div className="section">
        <div className="section-title">Timeline</div>
        <div className="timeline">
          <div className="timeline-item">
            <div className="timeline-dot" />
            <div className="timeline-content">
              <div className="timeline-title">Lot Created</div>
              <div className="timeline-time">{formatDate(lot.createdAt)}</div>
            </div>
          </div>
          {lot.moisture != null && (
            <div className="timeline-item">
              <div className="timeline-dot" />
              <div className="timeline-content">
                <div className="timeline-title">Quality Captured</div>
                <div className="timeline-time">Moisture: {lot.moisture}%</div>
              </div>
            </div>
          )}
          {attachments.length > 0 && (
            <div className="timeline-item">
              <div className="timeline-dot" />
              <div className="timeline-content">
                <div className="timeline-title">Evidence Attached</div>
                <div className="timeline-time">{attachments.length} photo(s)</div>
              </div>
            </div>
          )}
          {lot.totalValue && (
            <div className="timeline-item">
              <div className="timeline-dot" />
              <div className="timeline-content">
                <div className="timeline-title">Lot Finalized</div>
                <div className="timeline-time">₹{lot.totalValue.toLocaleString()}</div>
              </div>
            </div>
          )}
          {lot.syncStatus === 'synced' && (
            <div className="timeline-item">
              <div className="timeline-dot" style={{ borderColor: 'var(--success)', background: 'var(--success-light)' }} />
              <div className="timeline-content">
                <div className="timeline-title" style={{ color: 'var(--success)' }}>Synced to Server</div>
                <div className="timeline-time">{formatDate(lot.updatedAt)}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      {lot.syncStatus !== 'synced' && (
        <button className="btn btn-outline btn-block mt-16" onClick={() => addToast('Edit coming soon', 'info')}>
          <Edit size={16} /> Edit Lot
        </button>
      )}
    </div>
  );
}
