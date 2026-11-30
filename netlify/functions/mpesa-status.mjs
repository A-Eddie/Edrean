import {
  ConfigurationError,
  DarajaError,
  ValidationError,
  checkRateLimit,
  queryStkPushStatus,
  resolveAllowedOrigins,
} from '../../utils/mpesaService.js';

function corsHeadersFor(request) {
  const origin = request.headers.get('origin');
  const requestOrigin = new URL(request.url).origin;
  const allowed = resolveAllowedOrigins();
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && (origin === requestOrigin || allowed.includes(origin))) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return headers;
}

function getClientIp(request, context) {
  return (
    context?.ip ||
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function extractCheckoutRequestId(request) {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get('checkoutRequestId');
  if (fromQuery) return fromQuery;

  const segments = url.pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';
  if (last === 'mpesa-status' || last === 'status') return '';
  return decodeURIComponent(last);
}

export default async function handler(request, context) {
  const headers = corsHeadersFor(request);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ message: 'Method not allowed.' }), {
      status: 405,
      headers,
    });
  }

  const origin = request.headers.get('origin');
  if (origin && !headers['Access-Control-Allow-Origin']) {
    return new Response(JSON.stringify({ message: 'Origin not allowed.' }), {
      status: 403,
      headers,
    });
  }

  const rate = checkRateLimit(`status:${getClientIp(request, context)}`, {
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return new Response(JSON.stringify({ message: 'Too many status checks.' }), {
      status: 429,
      headers: { ...headers, 'Retry-After': String(rate.retryAfterSec) },
    });
  }

  const checkoutRequestId = extractCheckoutRequestId(request);

  try {
    const result = await queryStkPushStatus(checkoutRequestId);
    return new Response(JSON.stringify(result), { status: 200, headers });
  } catch (error) {
    if (error instanceof ValidationError) {
      return new Response(JSON.stringify({ message: error.message }), { status: 400, headers });
    }
    if (error instanceof ConfigurationError) {
      return new Response(
        JSON.stringify({ message: 'M-Pesa payment verification is not configured yet.' }),
        { status: 503, headers }
      );
    }
    if (error instanceof DarajaError) {
      return new Response(
        JSON.stringify({ status: 'pending', message: 'Still waiting for M-Pesa confirmation…' }),
        { status: 200, headers }
      );
    }

    console.error('[M-Pesa Status] Unexpected error:', error);
    return new Response(
      JSON.stringify({ message: 'Unable to check payment status right now.' }),
      { status: 500, headers }
    );
  }
}
