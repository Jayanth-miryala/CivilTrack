/**
 * CivicTrack REST API Client
 * Uses Axios with request interceptor for JWT/Bearer token authentication.
 * Beginner-friendly: Named export functions matching REST endpoints.
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
export const UPLOADS_BASE_URL = import.meta.env.VITE_UPLOADS_URL || 'http://localhost:5000/api/complaints/uploads';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Attach Bearer token from localStorage to outgoing requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('civictrack_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for session expiration handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If unauthorized on a protected route, clean stale token
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
        localStorage.removeItem('civictrack_token');
        localStorage.removeItem('civictrack_user');
      }
    }
    return Promise.reject(error);
  }
);

// Helper to construct full upload image URL
export const getImageUrl = (filename) => {
  if (!filename) return null;
  return `${UPLOADS_BASE_URL}/${filename}`;
};

// 1. Authentication APIs
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

// 2. Complaints APIs
export const complaintsAPI = {
  create: (formData) => api.post('/complaints', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  checkDuplicates: (data) => api.post('/complaints/check-duplicates', data),
  list: (params) => api.get('/complaints', { params }),
  getDetails: (idOrTracking) => api.get(`/complaints/${idOrTracking}`),
};

// 3. Workflow & Status Transitions APIs
export const workflowAPI = {
  updateStatus: (id, formData) => api.patch(`/complaints/${id}/status`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  assign: (id, data) => api.patch(`/complaints/${id}/assign`, data),
  escalate: (id, note) => api.post(`/complaints/${id}/escalate`, { note }),
  reopen: (id, reason) => api.post(`/complaints/${id}/reopen`, { reason }),
};

// 4. Duplicate Reviews
export const duplicatesAPI = {
  list: (decision = 'pending') => api.get('/duplicates', { params: { decision } }),
  resolve: (reviewId, data) => api.post(`/duplicates/${reviewId}/resolve`, data),
};

// 5. Feedback
export const feedbackAPI = {
  submit: (complaintId, data) => api.post(`/complaints/${complaintId}/feedback`, data),
};

// 6. Departments
export const departmentsAPI = {
  list: () => api.get('/departments'),
  create: (data) => api.post('/departments', data),
};

// 7. Dashboards
export const dashboardsAPI = {
  getCitizen: () => api.get('/dashboard/citizen'),
  getOfficer: () => api.get('/dashboard/officer'),
  getSupervisor: () => api.get('/dashboard/supervisor'),
  getAdmin: () => api.get('/dashboard/admin'),
};

// 8. Admin Management
export const adminAPI = {
  listUsers: (params) => api.get('/admin/users', { params }),
  createOfficer: (data) => api.post('/admin/officers', data),
  toggleUser: (userId) => api.patch(`/admin/users/${userId}/toggle-status`),
  getAuditLogs: (limit = 50) => api.get('/admin/audit-logs', { params: { limit } }),
};

export default api;
