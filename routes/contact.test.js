import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  EmailConfigurationError,
  escapeHtml,
  isEmailConfigured,
  sanitizeHeaderValue,
  sendContactEmail,
} from '../utils/emailService.js';
import contactHandler, { validateContactPayload } from '../netlify/functions/contact.mjs';

test('escapeHtml neutralizes HTML and attribute injection payloads', () => {
  const escaped = escapeHtml(`<script>alert("xss")</script> & 'quoted'`);
  assert.equal(
    escaped,
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#039;quoted&#039;'
  );
  assert.equal(escapeHtml(null), '');
});

test('sanitizeHeaderValue strips CR/LF characters to block header injection', () => {
  const sanitized = sanitizeHeaderValue('Project Inquiry\r\nBcc: attacker@evil.com\nSubject: Hijack');
  assert.equal(sanitized, 'Project Inquiry Bcc: attacker@evil.com Subject: Hijack');
  assert.equal(sanitized.includes('\r'), false);
  assert.equal(sanitized.includes('\n'), false);
});

test('isEmailConfigured validates credentials for gmail, sendgrid, and generic smtp', () => {
  assert.equal(isEmailConfigured({}), false);
  assert.equal(isEmailConfigured({ EMAIL_PROVIDER: 'gmail', GMAIL_USER: 'a@b.com' }), false);
  assert.equal(
    isEmailConfigured({
      EMAIL_PROVIDER: 'gmail',
      GMAIL_USER: 'a@b.com',
      GMAIL_APP_PASSWORD: 'app-password',
    }),
    true
  );
  assert.equal(isEmailConfigured({ EMAIL_PROVIDER: 'sendgrid' }), false);
  assert.equal(
    isEmailConfigured({ EMAIL_PROVIDER: 'sendgrid', SENDGRID_API_KEY: 'SG.key' }),
    true
  );
  assert.equal(
    isEmailConfigured({
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_USER: 'user',
      SMTP_PASS: 'pass',
    }),
    true
  );
});

test('sendContactEmail throws EmailConfigurationError when credentials are missing', async () => {
  await assert.rejects(
    () =>
      sendContactEmail(
        {
          name: 'Ada Lovelace',
          email: 'ada@example.com',
          subject: 'Engineering collaboration',
          message: 'Hello Edrean, I would love to collaborate on a systems project.',
        },
        {}
      ),
    EmailConfigurationError
  );
});

test('validateContactPayload enforces field lengths and valid email format', () => {
  const invalid = validateContactPayload({
    name: 'A',
    email: 'not-an-email',
    subject: 'Hi',
    message: 'Short',
  });
  assert.equal(invalid.valid, false);
  assert.deepEqual(
    invalid.errors.map((e) => e.field),
    ['name', 'email', 'subject', 'message']
  );

  const valid = validateContactPayload({
    name: 'Grace Hopper',
    email: 'grace@example.com',
    subject: 'Compiler project',
    message: 'Reaching out about a full-stack architecture collaboration.',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.errors.length, 0);
});

test('Netlify contact function enforces CORS allowlist, validation, and graceful 503 when unconfigured', async () => {
  const disallowedOriginReq = new Request('https://edreanochieng.netlify.app/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://evil.example.com',
    },
    body: JSON.stringify({}),
  });
  const forbiddenRes = await contactHandler(disallowedOriginReq, { ip: '198.51.100.10' });
  assert.equal(forbiddenRes.status, 403);

  const invalidPayloadReq = new Request('https://edreanochieng.netlify.app/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://edreanochieng.netlify.app',
    },
    body: JSON.stringify({
      name: 'A',
      email: 'bad',
      subject: 'No',
      message: 'Too short',
    }),
  });
  const badReqRes = await contactHandler(invalidPayloadReq, { ip: '198.51.100.11' });
  assert.equal(badReqRes.status, 400);
  assert.equal(
    badReqRes.headers.get('access-control-allow-origin'),
    'https://edreanochieng.netlify.app'
  );
  const badReqBody = await badReqRes.json();
  assert.equal(badReqBody.success, false);
  assert.equal(badReqBody.errors.length, 4);

  const savedEnv = {
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    GMAIL_USER: process.env.GMAIL_USER,
    GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD,
    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    SMTP_HOST: process.env.SMTP_HOST,
  };
  delete process.env.EMAIL_PROVIDER;
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  delete process.env.SENDGRID_API_KEY;
  delete process.env.SMTP_HOST;

  try {
    const validReq = new Request('https://edreanochieng.netlify.app/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://edreanochieng.netlify.app',
      },
      body: JSON.stringify({
        name: 'Grace Hopper',
        email: 'grace@example.com',
        subject: 'Collaboration',
        message: 'Hello Edrean, let us talk about an engineering role.',
      }),
    });
    const res = await contactHandler(validReq, { ip: '198.51.100.12' });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await res.json();
    assert.equal(body.success, false);
    assert.match(body.message, /edreanochieng@gmail\.com/);
  } finally {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('netlify.toml routes /api/contact to the Netlify contact function and index.js uses same-origin /api/contact', () => {
  const toml = fs.readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(toml, /from = "\/api\/contact"/);
  assert.match(toml, /to = "\/.netlify\/functions\/contact"/);

  const indexJs = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(indexJs, /fetch\('\/api\/contact'/);
  assert.equal(indexJs.includes('edrean-backend.vercel.app'), false);
  assert.equal(indexJs.includes('localhost:5000'), false);
  assert.equal(/\balert\s*\(/.test(indexJs), false);
});
