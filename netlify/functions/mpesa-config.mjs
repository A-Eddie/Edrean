import {
  getPublicDonationConfig,
  isAllowedRequestOrigin,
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
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return headers;
}

export default async function handler(request) {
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

  return new Response(JSON.stringify(getPublicDonationConfig(process.env)), {
    status: 200,
    headers,
  });
}
