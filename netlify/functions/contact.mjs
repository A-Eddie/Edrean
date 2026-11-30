import {
  EmailConfigurationError,
  sendConfirmationEmail,
  sendContactEmail,
} from '../../utils/emailService.js';
import { checkRateLimit, resolveAllowedOrigins } from '../../utils/mpesaService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactPayload(body) {
  const errors = [];
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!name) {
    errors.push({ field: 'name', message: 'Name is required' });
  } else if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 100 characters' });
  }

  if (!email) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  } else if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (!subject) {
    errors.push({ field: 'subject', message: 'Subject is required' });
  } else if (subject.length < 3 || subject.length > 200) {
    errors.push({ field: 'subject', message: 'Subject must be between 3 and 200 characters' });
  }

  if (!message) {
    errors.push({ field: 'message', message: 'Message is required' });
  } else if (message.length < 10 || message.length > 5000) {
    errors.push({ field: 'message', message: 'Message must be between 10 and 5000 characters' });
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { name, email, subject, message },
  };
}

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
    return new Response(
      JSON.stringify({ success: false, message: 'Method not allowed.' }),
      { status: 405, headers }
    );
  }

  const origin = request.headers.get('origin');
  if (origin && !headers['Access-Control-Allow-Origin']) {
    return new Response(
      JSON.stringify({ success: false, message: 'Origin not allowed.' }),
      { status: 403, headers }
    );
  }

  const rate = checkRateLimit(`contact:${getClientIp(request, context)}`, {
    maxRequests: 5,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Too many messages sent. Please wait a minute and try again.',
      }),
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
    return new Response(
      JSON.stringify({ success: false, message: 'Invalid JSON request body.' }),
      { status: 400, headers }
    );
  }

  const validation = validateContactPayload(body);
  if (!validation.valid) {
    return new Response(
      JSON.stringify({
        success: false,
        message: validation.errors[0]?.message || 'Please check the form fields and try again.',
        errors: validation.errors,
      }),
      { status: 400, headers }
    );
  }

  try {
    await sendContactEmail(validation.data);

    sendConfirmationEmail(validation.data.email, validation.data.name).catch((err) =>
      console.warn('Confirmation email failed (non-critical):', err?.message || err)
    );

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Your message has been sent successfully! I will get back to you soon.',
      }),
      { status: 200, headers }
    );
  } catch (error) {
    if (error instanceof EmailConfigurationError) {
      console.warn('Contact email delivery not configured:', error.message);
      return new Response(
        JSON.stringify({
          success: false,
          message:
            'Email delivery is not configured on this server yet. Please email edreanochieng@gmail.com directly.',
        }),
        { status: 503, headers }
      );
    }

    console.error('Contact function error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message:
          'There was an error sending your message. Please try again later or email edreanochieng@gmail.com directly.',
      }),
      { status: 500, headers }
    );
  }
}
