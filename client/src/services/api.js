import axios from 'axios';
import { getSession, saveSession, clearSession } from '../db/indexedDB';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
});

// Request interceptor - attach token
api.interceptors.request.use(async (config) => {
  const session = await getSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && error.response?.data?.code === 'TOKEN_EXPIRED' && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const session = await getSession();
        if (session?.refreshToken) {
          const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
            refreshToken: session.refreshToken
          });
          await saveSession({
            ...session,
            token: data.token,
            refreshToken: data.refreshToken
          });
          originalRequest.headers.Authorization = `Bearer ${data.token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        await clearSession();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

// Devices
export const deviceAPI = {
  register: (data) => api.post('/devices/register', data),
};

// Centers
export const centerAPI = {
  getMyCenters: () => api.get('/centers/me'),
  getCenter: (id) => api.get(`/centers/${id}`),
};

// Configs
export const configAPI = {
  getRateCards: (params) => api.get('/configs/rate-cards', { params }),
  getChecklists: (params) => api.get('/configs/checklists', { params }),
  getAll: (params) => api.get('/configs/all', { params }),
};

// SKUs
export const skuAPI = {
  getAll: (params) => api.get('/skus', { params }),
  getById: (id) => api.get(`/skus/${id}`),
};

// Sync
export const syncAPI = {
  uploadEvents: (data) => api.post('/sync/upload-events', data),
  pullUpdates: (params) => api.get('/sync/pull-updates', { params }),
};

// Farmers
export const farmerAPI = {
  create: (data) => api.post('/farmers', data),
  search: (params) => api.get('/farmers/search', { params }),
  getById: (id) => api.get(`/farmers/${id}`),
};

// Lots
export const lotAPI = {
  create: (data) => api.post('/lots', data),
  getAll: (params) => api.get('/lots', { params }),
  getById: (id) => api.get(`/lots/${id}`),
  requestCorrection: (id, data) => api.post(`/lots/${id}/correction-request`, data),
};

// Attachments
export const attachmentAPI = {
  requestUpload: (data) => api.post('/attachments/request-upload', data),
  upload: (attachmentId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/attachments/${attachmentId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000
    });
  },
  confirmUpload: (data) => api.post('/attachments/confirm-upload', data),
};

// Reports
export const reportAPI = {
  daily: (params) => api.get('/reports/daily', { params }),
  operatorPerformance: (params) => api.get('/reports/operator-performance', { params }),
};

// Audit
export const auditAPI = {
  getEvents: (params) => api.get('/audit/events', { params }),
};

export default api;
