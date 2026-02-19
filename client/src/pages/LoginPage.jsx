import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { LogIn, Wifi, WifiOff, Leaf, Eye, EyeOff, Shield } from 'lucide-react';

export default function LoginPage() {
  const { login, isOnline, addToast, user, selectedCenter, selectedShift } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (user) {
      if (selectedCenter && selectedShift) {
        navigate('/', { replace: true });
      } else {
        navigate('/setup', { replace: true });
      }
    }
  }, [user, selectedCenter, selectedShift, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isOnline) {
      setError('Internet connection required for first login');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      addToast('Login successful', 'success');
      navigate('/setup', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Branded Logo Area */}
        <div className="login-logo">
          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'var(--primary-gradient)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 12px', boxShadow: 'var(--shadow-lg)',
          }}>
            <Leaf size={32} color="#fff" strokeWidth={2.2} />
          </div>
          <h1>FieldOps</h1>
          <p style={{ color: 'var(--gray-500)', fontSize: 14, letterSpacing: '0.04em' }}>
            Collection & Procurement
          </p>
        </div>

        {/* Connectivity Indicator */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <span className={`connectivity-chip ${isOnline ? 'online' : 'offline'}`}
            style={{ fontSize: 13, padding: '5px 14px', borderRadius: 'var(--radius-full)' }}>
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            {isOnline ? 'Connected' : 'No Connection'}
          </span>
        </div>

        {/* Offline Warning */}
        {!isOnline && (
          <div className="alert warning" style={{ marginBottom: 20, fontSize: 13 }}>
            <WifiOff size={16} style={{ flexShrink: 0 }} />
            <span>Internet connection is required for first login. The app will work offline after initial setup.</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="alert error" style={{ marginBottom: 20, fontSize: 13 }}>
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600, fontSize: 13 }}>Email Address</label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@fieldops.com"
              required
              autoComplete="email"
              style={{ fontSize: 15, padding: '12px 14px' }}
            />
          </div>

          <div className="form-group" style={{ position: 'relative' }}>
            <label className="form-label" style={{ fontWeight: 600, fontSize: 13 }}>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                style={{ fontSize: 15, padding: '12px 44px 12px 14px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--gray-400)', padding: 4, display: 'flex',
                }}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={loading || !isOnline}
            style={{ marginTop: 8, fontSize: 16, fontWeight: 600, letterSpacing: '0.02em' }}
          >
            {loading ? (
              <><div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> Signing in...</>
            ) : (
              <><LogIn size={20} /> Sign In</>
            )}
          </button>
        </form>

        {/* Footer Hint */}
        <div style={{
          textAlign: 'center', marginTop: 24, padding: '14px 12px',
          background: 'var(--surface-sunken)', borderRadius: 'var(--radius-md)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 4 }}>
            <Shield size={14} color="var(--primary)" />
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-600)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Offline-First
            </span>
          </div>
          <p className="form-help" style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--gray-500)' }}>
            After sign-in, the app works fully offline.<br />
            Data syncs automatically when connected.
          </p>
        </div>
      </div>
    </div>
  );
}
