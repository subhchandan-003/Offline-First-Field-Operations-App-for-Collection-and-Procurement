import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getAllLotsLocal } from '../db/indexedDB';
import {
  Search, Package, Filter, ChevronRight, Droplets, Scale, ListFilter
} from 'lucide-react';

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'created', label: 'Created' },
  { value: 'hold_recommended', label: 'Hold' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'synced', label: 'Synced' },
];

const SYNC_STATUS_OPTIONS = [
  { value: '', label: 'All Sync' },
  { value: 'queued', label: 'Pending' },
  { value: 'synced', label: 'Synced' },
  { value: 'draft', label: 'Draft' },
];

export default function LotsListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [lots, setLots] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [syncFilter, setSyncFilter] = useState('');

  useEffect(() => {
    loadLots();
  }, []);

  const loadLots = async () => {
    const allLots = await getAllLotsLocal();
    setLots(allLots.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
  };

  const filtered = lots.filter(lot => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !lot.lotId?.toLowerCase().includes(q) &&
        !lot.farmerName?.toLowerCase().includes(q) &&
        !lot.farmerId?.toLowerCase().includes(q)
      ) return false;
    }
    if (statusFilter && lot.status !== statusFilter) return false;
    if (syncFilter && lot.syncStatus !== syncFilter) return false;
    return true;
  });

  const getStatusChipClass = (lot) => {
    if (lot.holdRecommended) return 'hold';
    if (lot.syncStatus === 'synced') return 'synced';
    if (lot.syncStatus === 'queued' || lot.syncStatus === 'syncing') return 'pending';
    if (lot.status === 'created') return 'created';
    return 'draft';
  };

  const getStatusLabel = (lot) => {
    if (lot.holdRecommended) return 'Hold';
    if (lot.syncStatus === 'synced') return 'Synced';
    if (lot.syncStatus === 'queued') return 'Pending';
    return lot.status?.replace('_', ' ') || 'Draft';
  };

  const formatDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' +
      d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="page">
      <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Package size={20} color="var(--primary)" /> Lots
      </h1>

      {/* Search */}
      <div className="search-bar" style={{ borderRadius: 'var(--radius-full)', marginBottom: 12 }}>
        <Search className="search-icon" size={18} />
        <input
          type="text"
          placeholder="Search lots, farmers…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ fontSize: 14 }}
        />
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
        <ListFilter size={13} color="var(--gray-400)" />
        <div className="filter-row" style={{ flex: 1 }}>
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              className={`filter-chip ${statusFilter === opt.value ? 'active' : ''}`}
              onClick={() => setStatusFilter(opt.value)}
              style={{ fontSize: 12, padding: '4px 10px' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-row" style={{ marginBottom: 10, marginLeft: 17 }}>
        {SYNC_STATUS_OPTIONS.map(opt => (
          <button
            key={opt.value}
            className={`filter-chip ${syncFilter === opt.value ? 'active' : ''}`}
            onClick={() => setSyncFilter(opt.value)}
            style={{ fontSize: 12, padding: '4px 10px' }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Results count */}
      <div className="form-help mb-8" style={{ fontSize: 12 }}>{filtered.length} lot(s) found</div>

      {/* Lot List */}
      {filtered.length === 0 ? (
        <div className="empty-state" style={{ padding: '40px 20px' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--gray-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
            <Package size={28} color="var(--gray-400)" />
          </div>
          <p style={{ color: 'var(--gray-500)', marginBottom: 12 }}>No lots found</p>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/new-lot')}>
            Create New Lot
          </button>
        </div>
      ) : (
        filtered.map(lot => (
          <div
            key={lot.lotId}
            className="list-item"
            onClick={() => navigate(`/lots/${lot.lotId}`)}
            style={{ padding: '12px 10px', borderRadius: 'var(--radius-md)', marginBottom: 6 }}
          >
            <div className="list-item-content">
              <div className="list-item-title" style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600 }}>{lot.lotId}</div>
              <div className="list-item-subtitle" style={{ fontSize: 12 }}>
                {lot.farmerName || lot.farmerId} · {lot.skuName || 'SKU N/A'}
              </div>
              <div className="list-item-subtitle" style={{ display: 'flex', gap: 10, marginTop: 4, fontSize: 11 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Scale size={11} /> {lot.weight} kg
                </span>
                {lot.moisture != null && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                    <Droplets size={11} /> {lot.moisture}%
                  </span>
                )}
                <span style={{ color: 'var(--gray-400)' }}>{formatDate(lot.createdAt)}</span>
              </div>
            </div>
            <div className="list-item-meta">
              <span className={`status-chip ${getStatusChipClass(lot)}`} style={{ fontSize: 11 }}>
                {getStatusLabel(lot)}
              </span>
              <ChevronRight size={16} color="var(--gray-300)" />
            </div>
          </div>
        ))
      )}
    </div>
  );
}
