import {
  ConfigurationError,
  DarajaError,
  ValidationError,
  checkRateLimit,
  createStkPush,
  isAllowedRequestOrigin,
  mapDarajaUserMessage,
  resolveRequestOrigin,
  validateDonationInput,
} from '../../utils/mpesaService.js';

function corsHeadersFor(request) {
  const origin = request.headers.get('origin');
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && isAllowedRequestOrigin(origin, request.headers, request.url)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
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

export default async function handler(request, context) {
  const headers = corsHeadersFor(request);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== 'POST') {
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

  const rate = checkRateLimit(`stk:${getClientIp(request, context)}`, {
    maxRequests: 6,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return new Response(
      JSON.stringify({ message: 'Too many payment requests. Please wait a minute and try again.' }),
      {
        status: 429,
        headers: { ...headers, 'Retry-After': String(rate.retryAfterSec) },
      }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ message: 'Invalid JSON request body.' }), {
      status: 400,
      headers,
    });
  }

  try {
    const validated = validateDonationInput(body);
    const requestOrigin = resolveRequestOrigin(request.headers, request.url);
    const { checkoutRequestId } = await createStkPush(validated, fetch, process.env, {
      requestOrigin,
    });

    return new Response(
      JSON.stringify({
        success: true,
        checkoutRequestId,
        message: 'STK Push sent. Complete the payment prompt on your phone.',
      }),
      { status: 202, headers }
    );
  } catch (error) {
    if (error instanceof ValidationError) {
      return new Response(
        JSON.stringify({ message: error.message, errors: error.errors }),
        { status: 400, headers }
      );
    }
    if (error instanceof ConfigurationError) {
      console.error('[M-Pesa Config]', error.message);
      return new Response(
        JSON.stringify({
          message:
            'M-Pesa Express is not configured on this deployment yet. Please try again later.',
        }),
        { status: 503, headers }
      );
    }
    if (error instanceof DarajaError) {
      console.error('[M-Pesa Daraja]', error.code || error.status || 'rejected', error.message);
      return new Response(
        JSON.stringify({
          message: mapDarajaUserMessage(error),
        }),
        { status: 502, headers }
      );
    }

    console.error('[M-Pesa Unexpected]', error);
    return new Response(
      JSON.stringify({
        message: 'The payment request could not be started. Please try again later.',
      }),
      { status: 500, headers }
    );
  }
}
