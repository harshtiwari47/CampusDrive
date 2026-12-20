export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function handleRouteError(err: unknown): Response {
  if (err instanceof ApiError) {
    return jsonResponse(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      err.status
    );
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  if (message.includes('QUOTA_EXCEEDED')) {
    return jsonResponse(
      {
        error: {
          code: 'QUOTA_EXCEEDED',
          message: message.replace(/^.*QUOTA_EXCEEDED:\s*/, ''),
        },
      },
      413
    );
  }
  if (message.includes('ORG_SUSPENDED')) {
    return jsonResponse(
      {
        error: {
          code: 'ORG_SUSPENDED',
          message: 'This organization is currently suspended by a platform administrator.',
        },
      },
      403
    );
  }
  if (message.includes('FORBIDDEN')) {
    return jsonResponse(
      {
        error: {
          code: 'FORBIDDEN',
          message: message.replace(/^.*FORBIDDEN:\s*/, ''),
        },
      },
      403
    );
  }
  if (message.includes('NOT_FOUND')) {
    return jsonResponse(
      {
        error: {
          code: 'NOT_FOUND',
          message: message.replace(/^.*NOT_FOUND:\s*/, ''),
        },
      },
      404
    );
  }
  if (message.includes('INVALID_')) {
    return jsonResponse(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: message.replace(/^.*INVALID_[A-Z_]+:\s*/, ''),
        },
      },
      400
    );
  }

  console.error('[CampusDrive API Error]', err);
  return jsonResponse(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected server error occurred.',
      },
    },
    500
  );
}
