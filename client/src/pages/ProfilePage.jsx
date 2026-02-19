import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, Clock, LogOut, ChevronRight, Shield, Smartphone, Leaf } from 'lucide-react';

export default function ProfilePage() {
  const { user, selectedCenter, selectedShift, logout, isOnline } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleChangeCenter = () => {
    navigate('/setup');
  };

  return (
    <div className="page">
      {/* Avatar Header Card */}
      <div className="card" style={{
        background: 'var(--primary-gradient)', color: '#fff',
        padding: '24px 20px', borderRadius: 'var(--radius-lg)', marginBottom: 20,
        textAlign: 'center',
      }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 10px', border: '2px solid rgba(255,255,255,0.3)',
        }}>
          <User size={28} color="#fff" />
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{user?.name || 'Operator'}</div>
        <div style={{ fontSize: 13, opacity: 0.85 }}>{user?.email}</div>
        <div style={{
          display: 'inline-block', marginTop: 8,
          background: 'rgba(255,255,255,0.2)', borderRadius: 'var(--radius-full)',
          padding: '3px 12px', fontSize: 11, fontWeight: 600,
          textTransform: 'uppercase', letterSpacing: '0.06em',
        }}>
          {user?.role}
        </div>
      </div>

      {/* Center & Shift Info */}
      <div className="section">
        <div className="section-title">Current Session</div>
        <div className="card">
          <div className="receipt-row">
            <span className="receipt-label"><MapPin size={14} /> Center</span>
            <span className="receipt-value">{selectedCenter?.name || 'Not selected'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label"><MapPin size={14} /> Code</span>
            <span className="receipt-value" style={{ fontFamily: 'var(--font-mono)' }}>{selectedCenter?.code || '—'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label"><Clock size={14} /> Shift</span>
            <span className="receipt-value">{selectedShift || 'Not selected'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label"><Smartphone size={14} /> Status</span>
            <span className={`status-chip ${isOnline ? 'synced' : 'hold'}`}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
        <button className="btn btn-outline btn-block mt-8" onClick={handleChangeCenter}>
          <MapPin size={16} /> Change Center / Shift
        </button>
      </div>

      {/* Location Details */}
      {selectedCenter?.location && (
        <div className="section">
          <div className="section-title">Center Location</div>
          <div className="card">
            <div className="receipt-row">
              <span className="receipt-label">Village</span>
              <span className="receipt-value">{selectedCenter.location.village}</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-label">District</span>
              <span className="receipt-value">{selectedCenter.location.district}</span>
            </div>
            <div className="receipt-row">
              <span className="receipt-label">State</span>
              <span className="receipt-value">{selectedCenter.location.state}</span>
            </div>
          </div>
        </div>
      )}

      {/* Supervisor Mode Link */}
      {(user?.role === 'supervisor' || user?.role === 'admin') && (
        <div className="section">
          <div className="section-title">Management</div>
          <button className="btn btn-outline btn-block" onClick={() => navigate('/supervisor')}>
            <Shield size={16} /> Supervisor Dashboard
          </button>
        </div>
      )}

      {/* App Info */}
      <div className="section">
        <div className="section-title">About</div>
        <div className="card">
          <div className="receipt-row">
            <span className="receipt-label"><Leaf size={14} color="var(--primary)" /> App</span>
            <span className="receipt-value" style={{ fontWeight: 600 }}>FieldOps v1.0.0</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Device ID</span>
            <span className="receipt-value" style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
              {localStorage.getItem('deviceId')?.slice(0, 12) || '—'}…
            </span>
          </div>
        </div>
      </div>

      {/* Logout */}
      <button className="btn btn-outline btn-block" onClick={handleLogout} style={{
        color: 'var(--danger)', borderColor: 'var(--danger)', marginTop: 20,
        fontWeight: 600, fontSize: 14,
      }}>
        <LogOut size={16} /> Sign Out
      </button>

      <div style={{ height: 24 }} />
    </div>
  );
}
