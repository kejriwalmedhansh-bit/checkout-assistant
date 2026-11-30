/**
 * Axios instance shared by every API module.
 *
 * Dealo's dashboard is public (no auth), so this is a minimal instance: a shared
 * baseURL + JSON headers and a plain error passthrough. Errors are surfaced to
 * callers unchanged; presentation is handled by `@/utils/errors`.
 */
import axios from 'axios';

import { API_BASE_URL } from '@/config';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Searches only read data, so when the server gives no answer at all (a
// dropped connection or a slow wake-up) try again quietly instead of showing
// "Could not reach Dealo" — shoppers were retrying by hand 3-4 times.
const RETRY_DELAYS_MS = [800, 2000];
const SAFE_TO_RETRY = /^\/(search|routes|card-options)(\/|$)/;
const canRetry = (config) =>
  config && (config.method === 'get' || SAFE_TO_RETRY.test(config.url || ''));

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const tried = config?.__retries || 0;
    if (error.response || !canRetry(config) || tried >= RETRY_DELAYS_MS.length) {
      return Promise.reject(error);
    }
    config.__retries = tried + 1;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[tried]));
    return apiClient(config);
  },
);
