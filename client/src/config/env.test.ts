import { describe, expect, it } from 'vitest';
import { getAppConfig } from './env';

describe('client environment configuration', () => {
  it('defaults to API mode when VITE_DEMO_MODE is unset or false', () => {
    expect(getAppConfig({ VITE_DEMO_MODE: undefined, VITE_API_BASE_URL: undefined })).toEqual({
      apiBaseUrl: 'http://localhost:4000/api',
      isDemoMode: false,
    });

    expect(
      getAppConfig({ VITE_DEMO_MODE: 'false', VITE_API_BASE_URL: 'https://api.tixora.in/api' }),
    ).toEqual({
      apiBaseUrl: 'https://api.tixora.in/api',
      isDemoMode: false,
    });
  });

  it('enables standalone demo mode strictly when VITE_DEMO_MODE equals true', () => {
    expect(getAppConfig({ VITE_DEMO_MODE: 'true' }).isDemoMode).toBe(true);
    expect(getAppConfig({ VITE_DEMO_MODE: 'TRUE' }).isDemoMode).toBe(false);
  });
});
