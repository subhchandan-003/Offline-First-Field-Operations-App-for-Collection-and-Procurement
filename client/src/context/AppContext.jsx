import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI, centerAPI, skuAPI, configAPI, deviceAPI } from '../services/api';
import {
  saveSession, getSession, clearSession, saveConfig, getConfig,
  saveFarmerLocal, dbClear, STORES, getOutboxCount
} from '../db/indexedDB';
import { v4 as uuidv4 } from 'uuid';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [selectedShift, setSelectedShift] = useState(null);
  const [centers, setCenters] = useState([]);
  const [skus, setSkus] = useState([]);
  const [checklist, setChecklist] = useState(null);
  const [rateCard, setRateCard] = useState(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [deviceId] = useState(() => {
    let id = localStorage.getItem('deviceId');
    if (!id) {
      id = `dev-${uuidv4().slice(0, 12)}`;
      localStorage.setItem('deviceId', id);
    }
    return id;
  });

  // Connectivity
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => { window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline); };
  }, []);

  // Restore session on mount
  useEffect(() => {
    restoreSession();
  }, []);

  const restoreSession = async () => {
    try {
      const session = await getSession();
      if (session?.token && session?.user) {
        setUser(session.user);
        setIsAuthenticated(true);

        if (session.centerId) {
          const cachedCenter = session.centers?.find(c => c._id === session.centerId);
          if (cachedCenter) setSelectedCenter(cachedCenter);
        }

        if (session.centers) setCenters(session.centers);
        if (session.shift) setSelectedShift(session.shift);

        // Load cached configs
        await loadCachedConfigs();

        // If online, refresh data in background
        if (navigator.onLine) {
          refreshOnlineData(session).catch(console.error);
        }
      }
    } catch (error) {
      console.error('Session restore error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCachedConfigs = async () => {
    const cachedSkus = await getConfig('skus');
    if (cachedSkus?.data) setSkus(cachedSkus.data);

    const cachedChecklist = await getConfig('checklist');
    if (cachedChecklist?.data) setChecklist(cachedChecklist.data);

    const cachedRateCard = await getConfig('rate_card');
    if (cachedRateCard?.data) setRateCard(cachedRateCard.data);
  };

  const refreshOnlineData = async (session) => {
    try {
      // Refresh centers
      const { data: centerData } = await centerAPI.getMyCenters();
      setCenters(centerData.centers);

      // Refresh SKUs
      const { data: skuData } = await skuAPI.getAll();
      setSkus(skuData.skus);
      await saveConfig('skus', { data: skuData.skus });

      // Refresh configs if center is selected
      const centerId = session?.centerId || selectedCenter?._id;
      if (centerId) {
        const { data: configData } = await configAPI.getAll({ centerId });
        if (configData.configs?.checklist) {
          setChecklist(configData.configs.checklist.payload);
          await saveConfig('checklist', { data: configData.configs.checklist.payload });
        }
        if (configData.configs?.rate_card) {
          setRateCard(configData.configs.rate_card.payload);
          await saveConfig('rate_card', { data: configData.configs.rate_card.payload });
        }
      }

      // Save updated session
      await saveSession({
        ...session,
        centers: centerData.centers
      });
    } catch (error) {
      console.error('Data refresh error:', error);
    }
  };

  const login = async (email, password) => {
    const { data } = await authAPI.login(email, password);
    setUser(data.user);
    setIsAuthenticated(true);

    // Save session immediately so subsequent API calls have the token
    await saveSession({
      token: data.token,
      refreshToken: data.refreshToken,
      user: data.user,
      deviceId
    });

    // Fetch centers
    let centerList = [];
    try {
      const { data: centerData } = await centerAPI.getMyCenters();
      centerList = centerData.centers;
      setCenters(centerList);
    } catch (e) { console.error('Centers fetch error:', e); }

    // Get SKUs
    try {
      const { data: skuData } = await skuAPI.getAll();
      setSkus(skuData.skus);
      await saveConfig('skus', { data: skuData.skus });
    } catch (e) { console.error('SKUs fetch error:', e); }

    // Register device
    try {
      await deviceAPI.register({
        deviceId,
        deviceName: navigator.userAgent.slice(0, 50),
        platform: navigator.platform,
        appVersion: '1.0.0'
      });
    } catch (e) { console.error('Device registration error:', e); }

    // Update session with centers
    await saveSession({
      token: data.token,
      refreshToken: data.refreshToken,
      user: data.user,
      centers: centerList,
      deviceId
    });

    return data;
  };

  const logout = async () => {
    try {
      if (isOnline) await authAPI.logout();
    } catch (e) { /* ignore */ }
    setUser(null);
    setIsAuthenticated(false);
    setSelectedCenter(null);
    setSelectedShift(null);
    await clearSession();
  };

  const selectCenter = async (center) => {
    setSelectedCenter(center);
    const session = await getSession();
    if (session) {
      await saveSession({ ...session, centerId: center._id });
    }

    // Load center-specific configs
    if (isOnline) {
      try {
        const { data } = await configAPI.getAll({ centerId: center._id });
        if (data.configs?.checklist) {
          setChecklist(data.configs.checklist.payload);
          await saveConfig('checklist', { data: data.configs.checklist.payload });
        }
        if (data.configs?.rate_card) {
          setRateCard(data.configs.rate_card.payload);
          await saveConfig('rate_card', { data: data.configs.rate_card.payload });
        }
      } catch (e) { console.error('Config load error:', e); }
    }
  };

  const selectShift = async (shift) => {
    setSelectedShift(shift);
    const session = await getSession();
    if (session) {
      await saveSession({ ...session, shift });
    }
  };

  const addToast = useCallback((message, type = 'info', duration = 3000) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
  }, []);

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getOutboxCount();
      setPendingSyncCount(count);
    } catch { /* ignore */ }
  }, []);

  const value = {
    user, isAuthenticated, loading,
    isOnline, deviceId,
    selectedCenter, selectedShift,
    centers, skus, checklist, rateCard,
    pendingSyncCount, setPendingSyncCount, refreshPendingCount,
    lastSyncAt, setLastSyncAt,
    toasts,
    login, logout,
    selectCenter, selectShift,
    addToast,
    refreshOnlineData
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
