// API Response Utilities
export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

export function jsonResponse(data, options = {}) {
  const { status = 200, headers = {} } = options;
  
  return Response.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      ...headers
    }
  });
}

export function successResponse(data, message = null) {
  return jsonResponse({
    success: true,
    data,
    ...(message && { message })
  });
}

export function errorResponse(message, details = null, status = 500) {
  return jsonResponse({
    success: false,
    error: {
      message,
      ...(details && { details })
    }
  }, { status });
}
