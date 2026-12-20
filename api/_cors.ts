const DEFAULT_ALLOWED_ORIGINS = [
  'https://laxexe.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function getAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGIN;
  if (!configured) return DEFAULT_ALLOWED_ORIGINS;
  return configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function getCorsHeaders(request: Request): Record<string, string> {
  const requestOrigin = request.headers.get('origin') || '';
  const allowedOrigins = getAllowedOrigins();
  const isAllowed =
    allowedOrigins.includes('*') ||
    (requestOrigin && allowedOrigins.includes(requestOrigin));

  return {
    'Access-Control-Allow-Origin': isAllowed
      ? allowedOrigins.includes('*')
        ? '*'
        : requestOrigin
      : allowedOrigins[0] || 'https://laxexe.github.io',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

export function handleOptions(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export function jsonResponse(
  request: Request,
  body: unknown,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...getCorsHeaders(request),
    },
  });
}
