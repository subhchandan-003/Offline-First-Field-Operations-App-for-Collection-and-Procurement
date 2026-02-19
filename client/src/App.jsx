import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from './context/AppContext';
import LoginPage from './pages/LoginPage';
import SetupPage from './pages/SetupPage';
import HomePage from './pages/HomePage';
import NewLotPage from './pages/NewLotPage';
import LotsListPage from './pages/LotsListPage';
import LotDetailPage from './pages/LotDetailPage';
import SyncHubPage from './pages/SyncHubPage';
import ProfilePage from './pages/ProfilePage';
import SupervisorPage from './pages/SupervisorPage';
import {
  Home, PlusCircle, List, RefreshCw, User, Wifi, WifiOff,
  Leaf, CloudOff, CheckCircle
} from 'lucide-react';

function RequireAuth({ children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireSetup({ children }) {
  const { user, selectedCenter, selectedShift } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (!selectedCenter || !selectedShift) return <Navigate to="/setup" replace />;
  return children;
}

function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { pendingSyncCount } = useApp();

  const tabs = [
    { path: '/', icon: Home, label: 'Home' },
    { path: '/lots', icon: List, label: 'Lots' },
    { path: '/new-lot', icon: PlusCircle, label: 'New Lot', isCenter: true },
    { path: '/sync', icon: RefreshCw, label: 'Sync', badge: pendingSyncCount },
    { path: '/profile', icon: User, label: 'Profile' }
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  // Hide nav on login, setup, and full-screen pages
  const hiddenPaths = ['/login', '/setup'];
  if (hiddenPaths.some(p => location.pathname.startsWith(p))) return null;

  return (
    <nav className="bottom-nav">
      {tabs.map(tab => (
        <button
          key={tab.path}
          className={`bottom-nav-item ${isActive(tab.path) ? 'active' : ''}`}
          onClick={() => navigate(tab.path)}
          style={tab.isCenter ? {
            marginTop: -18,
            background: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
            color: '#fff',
            width: 52, height: 52,
            borderRadius: '50%',
            padding: 0,
            boxShadow: '0 4px 12px rgba(15,118,110,0.35)',
            gap: 0,
          } : {}}
        >
          <tab.icon size={tab.isCenter ? 24 : 20} strokeWidth={tab.isCenter ? 2.5 : 2} />
          {!tab.isCenter && <span>{tab.label}</span>}
          {tab.badge > 0 && <span className="nav-badge">{tab.badge > 99 ? '99+' : tab.badge}</span>}
        </button>
      ))}
    </nav>
  );
}

function TopStrip() {
  const { selectedCenter, isOnline, pendingSyncCount } = useApp();
  const location = useLocation();

  const hiddenPaths = ['/login', '/setup'];
  if (hiddenPaths.some(p => location.pathname.startsWith(p))) return null;

  return (
    <div className="top-strip">
      <div className="top-strip-left">
        <Leaf size={18} strokeWidth={2.5} />
        <span className="top-strip-center">{selectedCenter?.code || 'FieldOps'}</span>
        {selectedCenter?.name && (
          <span style={{ fontSize: 11, opacity: 0.75, fontWeight: 500, marginLeft: -4 }}>
            · {selectedCenter.name}
          </span>
        )}
      </div>
      <div className="top-strip-right">
        {pendingSyncCount > 0 && (
          <span className="sync-badge" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <RefreshCw size={10} />
            {pendingSyncCount}
          </span>
        )}
        <span className={`connectivity-chip ${isOnline ? 'online' : 'offline'}`}>
          {isOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </div>
    </div>
  );
}

function ToastContainer() {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map(toast => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const { loading } = useApp();

  if (loading) {
    return (
      <div className="app-layout" style={{ background: 'linear-gradient(135deg, #0f766e 0%, #115e59 50%, #134e4a 100%)' }}>
        <div className="loading-overlay" style={{ color: 'rgba(255,255,255,0.9)' }}>
          <Leaf size={48} strokeWidth={1.5} style={{ marginBottom: 8, opacity: 0.9 }} />
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.5px' }}>FieldOps</div>
          <div style={{ fontSize: 12, opacity: 0.6, marginBottom: 16 }}>Offline-First Field Operations</div>
          <div className="spinner" style={{ borderColor: 'rgba(255,255,255,0.2)', borderTopColor: 'rgba(255,255,255,0.9)' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <TopStrip />
      <main className="app-main">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/setup" element={<RequireAuth><SetupPage /></RequireAuth>} />
          <Route path="/" element={<RequireSetup><HomePage /></RequireSetup>} />
          <Route path="/new-lot" element={<RequireSetup><NewLotPage /></RequireSetup>} />
          <Route path="/lots" element={<RequireSetup><LotsListPage /></RequireSetup>} />
          <Route path="/lots/:lotId" element={<RequireSetup><LotDetailPage /></RequireSetup>} />
          <Route path="/sync" element={<RequireSetup><SyncHubPage /></RequireSetup>} />
          <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/supervisor" element={<RequireAuth><SupervisorPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
      <ToastContainer />
    </div>
  );
}
