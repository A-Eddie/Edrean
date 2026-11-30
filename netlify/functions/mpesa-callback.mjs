import {
  ValidationError,
  processStkCallback,
  verifyCallbackToken,
} from '../../utils/mpesaService.js';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export default async function handler(request) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: 'Method not allowed.' }), {
      status: 405,
      headers: JSON_HEADERS,
    });
  }

  const url = new URL(request.url);
  const providedToken = url.searchParams.get('token');
  if (!verifyCallbackToken(providedToken)) {
    console.warn('[M-Pesa Callback] Rejected callback with invalid token.');
    return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: 'Unauthorized callback.' }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: 'Invalid JSON payload.' }), {
      status: 400,
      headers: JSON_HEADERS,
    });
  }

  try {
    const record = processStkCallback(body);
    console.info(
      `[M-Pesa Callback] CheckoutRequestID=${record.checkoutRequestId} ResultCode=${record.resultCode} Status=${record.status}`
    );
    return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted.' }), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      console.warn('[M-Pesa Callback] Rejected malformed Daraja callback.');
      return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: 'Invalid callback.' }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }
    console.error('[M-Pesa Callback] Unexpected error:', error);
    return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: 'Callback error.' }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
}
