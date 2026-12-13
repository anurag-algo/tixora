import { describe, expect, it } from 'vitest';
import {
  createNormalizedApiError,
  getApiErrorCode,
  getApiErrorMessage,
  isNotFoundOrInvalidIdError,
} from './apiError';

describe('apiError normalized backend envelope helpers', () => {
  it('extracts code and message from backend { error: { code, message } } payloads', () => {
    const backendAxiosError = {
      isAxiosError: true,
      message: 'Request failed with status code 409',
      response: {
        status: 409,
        data: {
          error: {
            code: 'INSUFFICIENT_SEATS',
            message: 'Insufficient tickets available',
          },
        },
      },
    };

    expect(getApiErrorMessage(backendAxiosError)).toBe('Insufficient tickets available');
    expect(getApiErrorCode(backendAxiosError)).toBe('INSUFFICIENT_SEATS');
    expect(isNotFoundOrInvalidIdError(backendAxiosError)).toBe(false);
  });

  it('supports legacy flat message payloads and network fallbacks cleanly', () => {
    expect(
      getApiErrorMessage({
        response: {
          status: 503,
          data: { message: 'Catalog temporarily offline' },
        },
      }),
    ).toBe('Catalog temporarily offline');

    expect(getApiErrorMessage(new Error('Network Error'))).toBe('Network Error');
    expect(getApiErrorMessage(null, 'Custom fallback')).toBe('Custom fallback');
  });

  it('detects 404/400 errors and builds structured NormalizedApiError objects', () => {
    expect(isNotFoundOrInvalidIdError({ response: { status: 404 } })).toBe(true);
    expect(isNotFoundOrInvalidIdError({ response: { status: 400 } })).toBe(true);

    const err = createNormalizedApiError(
      409,
      'EVENT_NOT_BOOKABLE',
      'Event is not open for booking',
    );
    expect(err.response.status).toBe(409);
    expect(err.response.data.error.code).toBe('EVENT_NOT_BOOKABLE');
    expect(getApiErrorMessage(err)).toBe('Event is not open for booking');
    expect(getApiErrorCode(err)).toBe('EVENT_NOT_BOOKABLE');
  });
});
