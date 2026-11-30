import axios from 'axios';

let accessTokenMemory: string | null = null;
let refreshTokenMemory: string | null = null;
let onTokenRefresh: ((token: string) => void) | null = null;

export function setTokensInMemory(access: string | null, refresh: string | null) {
  accessTokenMemory = access;
  refreshTokenMemory = refresh;
}

export function getAccessTokenMemory() {
  return accessTokenMemory;
}

export function getRefreshTokenMemory() {
  return refreshTokenMemory;
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : 'http://localhost:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    if (accessTokenMemory) {
      config.headers.Authorization = `Bearer ${accessTokenMemory}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      if (refreshTokenMemory) {
        try {
          const res = await axios.post(`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/api/auth/refresh/`, {
            refresh: refreshTokenMemory,
          });
          const newAccess = res.data.access;
          accessTokenMemory = newAccess;
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          if (onTokenRefresh) onTokenRefresh(newAccess);
          return api(originalRequest);
        } catch (refreshError) {
          // Refresh token expired or invalid; clear session
          accessTokenMemory = null;
          refreshTokenMemory = null;
          return Promise.reject(refreshError);
        }
      }
    }
    return Promise.reject(error);
  }
);

export function setOnTokenRefresh(callback: (token: string) => void) {
  onTokenRefresh = callback;
}
