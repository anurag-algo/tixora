export interface ClientAppConfig {
  apiBaseUrl: string;
  isDemoMode: boolean;
}

export interface RawClientEnv {
  VITE_API_BASE_URL?: string;
  VITE_DEMO_MODE?: string;
  VITE_GOOGLE_CLIENT_ID?: string;
}

const DEFAULT_API_BASE_URL = 'http://localhost:4000/api';

export function getAppConfig(rawEnv: RawClientEnv = import.meta.env): ClientAppConfig {
  const trimmedUrl = rawEnv.VITE_API_BASE_URL?.trim();

  return {
    apiBaseUrl: trimmedUrl && trimmedUrl.length > 0 ? trimmedUrl : DEFAULT_API_BASE_URL,
    isDemoMode: rawEnv.VITE_DEMO_MODE === 'true',
  };
}

export function isDemoModeEnabled(): boolean {
  return getAppConfig().isDemoMode;
}

export function getGoogleClientId(rawEnv: RawClientEnv = import.meta.env): string | null {
  const trimmed = rawEnv.VITE_GOOGLE_CLIENT_ID?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}
