import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptors for error handling
api.interceptors.response.use(
  response => response,
  error => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

export const promptAPI = {
  generate: (prompt) => api.post('/prompt', { prompt })
};

export const plansAPI = {
  list: (params) => api.get('/plans', { params }),
  get: (id) => api.get(`/plans/${id}`),
  approve: (id) => api.post(`/plans/${id}/approve`, { approve: true }),
  cancel: (id) => api.post(`/plans/${id}/cancel`)
};

export const executionsAPI = {
  getLogs: (planId) => api.get(`/executions/${planId}/logs`),
  getSummary: (planId) => api.get(`/executions/${planId}/summary`)
};

export const resourcesAPI = {
  list: (params) => api.get('/resources', { params }),
  get: (id) => api.get(`/resources/${id}`),
  getStats: () => api.get('/resources/stats/summary')
};

export default api;