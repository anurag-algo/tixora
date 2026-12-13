export interface NormalizedApiErrorShape {
  response: {
    status: number;
    data: {
      error: {
        code: string;
        message: string;
        details?: unknown;
      };
    };
  };
  message: string;
}

interface RawAxiosErrorShape {
  response?: {
    status?: unknown;
    data?: {
      error?: {
        code?: unknown;
        message?: unknown;
      };
      message?: unknown;
    };
  };
  message?: unknown;
}

export function createNormalizedApiError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
): NormalizedApiErrorShape {
  return {
    message,
    response: {
      status,
      data: {
        error: {
          code,
          message,
          ...(details !== undefined ? { details } : {}),
        },
      },
    },
  };
}

export function getApiErrorStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const status = (error as RawAxiosErrorShape).response?.status;
  return typeof status === 'number' ? status : null;
}

export function getApiErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }

  const code = (error as RawAxiosErrorShape).response?.data?.error?.code;
  return typeof code === 'string' && code.trim().length > 0 ? code.trim() : null;
}

export function isNotFoundOrInvalidIdError(error: unknown): boolean {
  const status = getApiErrorStatus(error);
  return status === 404 || status === 400;
}

export function getApiErrorMessage(
  error: unknown,
  fallbackMessage: string = 'Unable to load events right now. Please try again.',
): string {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as RawAxiosErrorShape;
    const envelopeMessage = candidate.response?.data?.error?.message;
    if (typeof envelopeMessage === 'string' && envelopeMessage.trim().length > 0) {
      return envelopeMessage;
    }

    const legacyMessage = candidate.response?.data?.message;
    if (typeof legacyMessage === 'string' && legacyMessage.trim().length > 0) {
      return legacyMessage;
    }

    if (typeof candidate.message === 'string' && candidate.message.trim().length > 0) {
      return candidate.message;
    }
  }

  return fallbackMessage;
}
