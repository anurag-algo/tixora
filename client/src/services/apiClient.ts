import axios from 'axios';
import { getAppConfig } from '../config/env';

const { apiBaseUrl } = getAppConfig();

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});
