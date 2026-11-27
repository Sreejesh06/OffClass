import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const NON_REFRESHABLE_PATHS = [
  '/auth/login',
  '/auth/login/totp',
  '/auth/signup',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
];

// Single-flight promise so concurrent 401s share one `/auth/refresh` call
// and never trigger refresh-token family reuse revocation on the server.
let refreshInFlight: Promise<void> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Never attach or refresh auth cookies for zero-knowledge airgapped requests
    if (originalRequest.withCredentials === false) {
      return Promise.reject(error);
    }

    const requestUrl = originalRequest.url || '';
    if (NON_REFRESHABLE_PATHS.some((path) => requestUrl.includes(path))) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshInFlight) {
        refreshInFlight = api
          .post('/auth/refresh')
          .then(() => undefined)
          .finally(() => {
            refreshInFlight = null;
          });
      }
      await refreshInFlight;
      return await api(originalRequest);
    } catch {
      return Promise.reject(error);
    }
  },
);
