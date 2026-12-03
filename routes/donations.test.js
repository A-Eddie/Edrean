import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ConfigurationError,
  DEFAULT_CALLBACK_URL,
  DEFAULT_HOSTED_ORIGIN,
  ValidationError,
  clearRateLimitStore,
  clearTokenCache,
  clearTransactionStore,
  createStkPush,
  getDarajaConfig,
  getPublicDonationConfig,
  isAllowedRequestOrigin,
  normalizeKenyanPhone,
  processStkCallback,
  queryStkPushStatus,
  resolveAllowedOrigins,
  resolveCallbackUrl,
  resolveRequestOrigin,
  validateDonationInput,
  verifyCallbackToken,
} from '../utils/mpesaService.js';
import stkPushHandler from '../netlify/functions/mpesa-stk-push.mjs';
import callbackHandler from '../netlify/functions/mpesa-callback.mjs';
import statusHandler from '../netlify/functions/mpesa-status.mjs';
import configHandler from '../netlify/functions/mpesa-config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MOCK_ENV = {
  MPESA_CONSUMER_KEY: 'test-consumer-key',
  MPESA_CONSUMER_SECRET: 'test-consumer-secret',
  MPESA_SHORTCODE: '174379',
  MPESA_PASSKEY: 'test-passkey-12345',
  MPESA_ENV: 'sandbox',
  MPESA_TRANSACTION_TYPE: 'CustomerPayBillOnline',
};

test('normalizes valid Kenyan phone formats and rejects invalid numbers', () => {
  assert.equal(normalizeKenyanPhone('0712 345 678'), '254712345678');
  assert.equal(normalizeKenyanPhone('+254 112-345-678'), '254112345678');
  assert.equal(normalizeKenyanPhone('254712345678'), '254712345678');
  assert.equal(normalizeKenyanPhone('712345678'), '254712345678');
  assert.equal(normalizeKenyanPhone('0812345678'), null);
  assert.equal(normalizeKenyanPhone('12345'), null);
});

test('defaults callback URL and CORS allowlist to edreanochieng.netlify.app and rejects unsafe hosts', () => {
  assert.equal(resolveCallbackUrl({}), DEFAULT_CALLBACK_URL);
  assert.equal(DEFAULT_CALLBACK_URL, 'https://edreanochieng.netlify.app/api/donations/callback');

  const withSecret = resolveCallbackUrl({ MPESA_CALLBACK_SECRET: 'whsec_test_123' });
  assert.equal(
    withSecret,
    'https://edreanochieng.netlify.app/api/donations/callback?token=whsec_test_123'
  );
  assert.equal(verifyCallbackToken('whsec_test_123', { MPESA_CALLBACK_SECRET: 'whsec_test_123' }), true);
  assert.equal(verifyCallbackToken('wrong', { MPESA_CALLBACK_SECRET: 'whsec_test_123' }), false);

  assert.throws(
    () => resolveCallbackUrl({ MPESA_CALLBACK_URL: 'https://localhost/api/donations/callback' }),
    ConfigurationError
  );
  assert.throws(
    () => resolveCallbackUrl({ MPESA_CALLBACK_URL: 'http://edreanochieng.netlify.app/api/donations/callback' }),
    ConfigurationError
  );
  assert.throws(
    () => resolveCallbackUrl({ MPESA_CALLBACK_URL: 'https://169.254.169.254/latest/meta-data' }),
    ConfigurationError
  );

  const origins = resolveAllowedOrigins({});
  assert.ok(origins.includes(DEFAULT_HOSTED_ORIGIN));
  assert.ok(origins.includes('http://localhost:3000'));
});

test('supports 5 to 7 digit PayBill/Till shortcodes and partyB', () => {
  const cfg = getDarajaConfig({
    ...MOCK_ENV,
    MPESA_SHORTCODE: '400200',
    MPESA_PARTY_B: '9876543',
    MPESA_TRANSACTION_TYPE: 'CustomerBuyGoodsOnline',
  });
  assert.equal(cfg.shortCode, '400200');
  assert.equal(cfg.partyB, '9876543');
  assert.equal(cfg.callbackUrl, DEFAULT_CALLBACK_URL);
});

test('createStkPush sends properly formatted Daraja OAuth and STK Push request with Netlify callback URL', async () => {
  clearTransactionStore();
  clearTokenCache();
  const calls = [];
  const mockFetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('/oauth/v1/generate')) {
      return new Response(JSON.stringify({ access_token: 'mock-access-token' }), { status: 200 });
    }
    if (url.includes('/mpesa/stkpush/v1/processrequest')) {
      return new Response(
        JSON.stringify({
          MerchantRequestID: '29115-34620561-1',
          CheckoutRequestID: 'ws_CO_191220261020363925',
          ResponseCode: '0',
          ResponseDescription: 'Success. Request accepted for processing',
          CustomerMessage: 'Success. Request accepted for processing',
        }),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const validated = validateDonationInput({ amount: 500, phoneNumber: '0712345678' });
  const result = await createStkPush(validated, mockFetch, MOCK_ENV);

  assert.equal(result.checkoutRequestId, 'ws_CO_191220261020363925');
  assert.equal(calls.length, 2);
  assert.equal(
    calls[0].url,
    'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
  );
  const sentBody = JSON.parse(calls[1].options.body);
  assert.equal(sentBody.BusinessShortCode, '174379');
  assert.equal(sentBody.PartyA, '254712345678');
  assert.equal(sentBody.PhoneNumber, '254712345678');
  assert.equal(sentBody.Amount, 500);
  assert.equal(sentBody.CallBackURL, 'https://edreanochieng.netlify.app/api/donations/callback');
});

test('processStkCallback records receipt and queryStkPushStatus serves callback or Daraja query', async () => {
  clearTransactionStore();

  const record = processStkCallback({
    Body: {
      stkCallback: {
        CheckoutRequestID: 'ws_CO_999111222333444',
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 500 },
            { Name: 'MpesaReceiptNumber', Value: 'SLK8A1B2C3' },
            { Name: 'PhoneNumber', Value: 254712345678 },
          ],
        },
      },
    },
  });

  assert.equal(record.status, 'completed');
  assert.equal(record.receiptNumber, 'SLK8A1B2C3');

  // Cached finalized callback should resolve without needing another Daraja HTTP call
  const statusFromCache = await queryStkPushStatus('ws_CO_999111222333444', async () => {
    throw new Error('Should not call fetch when callback is already cached');
  }, MOCK_ENV);
  assert.equal(statusFromCache.status, 'completed');
  assert.equal(statusFromCache.receiptNumber, 'SLK8A1B2C3');

  // Pending Daraja query (500.001.1001) should return pending without throwing
  const pendingMockFetch = async (url) => {
    if (url.includes('/oauth/v1/generate')) {
      return new Response(JSON.stringify({ access_token: 'mock-token' }), { status: 200 });
    }
    return new Response(
      JSON.stringify({
        errorCode: '500.001.1001',
        errorMessage: 'The transaction is being processed',
      }),
      { status: 500 }
    );
  };
  const pending = await queryStkPushStatus('ws_CO_888111222333444', pendingMockFetch, MOCK_ENV);
  assert.equal(pending.status, 'pending');

  assert.throws(() => processStkCallback({ Body: {} }), ValidationError);
});

test('Netlify functions and netlify.toml wire edreanochieng.netlify.app routes and CORS safely', async () => {
  clearRateLimitStore();
  clearTransactionStore();

  const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
  assert.ok(toml.includes('/api/donations/stk-push'));
  assert.ok(toml.includes('/.netlify/functions/mpesa-stk-push'));
  assert.ok(toml.includes('/api/donations/callback'));
  assert.ok(toml.includes('/.netlify/functions/mpesa-callback'));
  assert.ok(toml.includes('/api/donations/status/*'));
  assert.ok(toml.includes('/.netlify/functions/mpesa-status/:splat'));

  // Preflight CORS for edreanochieng.netlify.app
  const preflight = await stkPushHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/stk-push', {
      method: 'OPTIONS',
      headers: { Origin: 'https://edreanochieng.netlify.app' },
    }),
    { ip: '203.0.113.10' }
  );
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get('access-control-allow-origin'),
    'https://edreanochieng.netlify.app'
  );

  // Rejects disallowed cross-origin requests
  const blocked = await stkPushHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/stk-push', {
      method: 'POST',
      headers: {
        Origin: 'https://evil-site.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: 500, phoneNumber: '0712345678' }),
    }),
    { ip: '203.0.113.11' }
  );
  assert.equal(blocked.status, 403);

  // Rejects invalid donation payload with 400
  const invalid = await stkPushHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/stk-push', {
      method: 'POST',
      headers: {
        Origin: 'https://edreanochieng.netlify.app',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: 0, phoneNumber: '123' }),
    }),
    { ip: '203.0.113.12' }
  );
  assert.equal(invalid.status, 400);

  // Callback accepts valid Daraja webhook and updates status endpoint
  const cbRes = await callbackHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Body: {
          stkCallback: {
            CheckoutRequestID: 'ws_CO_NETLIFY_TEST_001',
            ResultCode: 0,
            CallbackMetadata: {
              Item: [{ Name: 'MpesaReceiptNumber', Value: 'NTL987654' }],
            },
          },
        },
      }),
    })
  );
  assert.equal(cbRes.status, 200);

  const statusRes = await statusHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/status/ws_CO_NETLIFY_TEST_001', {
      method: 'GET',
      headers: { Origin: 'https://edreanochieng.netlify.app' },
    }),
    { ip: '203.0.113.12' }
  );
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.status, 'completed');
  assert.equal(statusJson.receiptNumber, 'NTL987654');
});

test('caches OAuth access token across STK push and status queries, normalizes env aliases, and derives public HTTPS callback origin', async () => {
  clearTransactionStore();
  clearTokenCache();

  const normalizedCfg = getDarajaConfig(
    {
      MPESA_CONSUMER_KEY: '"quoted-key"',
      MPESA_CONSUMER_SECRET: "'quoted-secret'",
      MPESA_SHORTCODE: ' 600123 ',
      MPESA_PASSKEY: ' "passkey-abc" ',
      MPESA_ENV: 'live',
      MPESA_TRANSACTION_TYPE: 'till',
    },
    { requestOrigin: 'https://my-app.europe-west2.run.app' }
  );
  assert.equal(normalizedCfg.environment, 'production');
  assert.equal(normalizedCfg.apiBaseUrl, 'https://api.safaricom.co.ke');
  assert.equal(normalizedCfg.transactionType, 'CustomerBuyGoodsOnline');
  assert.equal(normalizedCfg.consumerKey, 'quoted-key');
  assert.equal(normalizedCfg.consumerSecret, 'quoted-secret');
  assert.equal(
    normalizedCfg.callbackUrl,
    'https://my-app.europe-west2.run.app/api/donations/callback'
  );

  // When MPESA_ENV and MPESA_TRANSACTION_TYPE are omitted with a non-sandbox shortcode & distinct PartyB
  const inferredProd = getDarajaConfig({
    MPESA_CONSUMER_KEY: 'live-key',
    MPESA_CONSUMER_SECRET: 'live-secret',
    MPESA_SHORTCODE: '412345',
    MPESA_PARTY_B: '9123456',
    MPESA_PASSKEY: 'live-passkey',
  });
  assert.equal(inferredProd.environment, 'production');
  assert.equal(inferredProd.transactionType, 'CustomerBuyGoodsOnline');

  // Localhost requestOrigin must NOT override default hosted callback
  assert.equal(
    resolveCallbackUrl({}, 'http://localhost:3000'),
    DEFAULT_CALLBACK_URL
  );

  let oauthCalls = 0;
  const mockFetch = async (url) => {
    if (url.includes('/oauth/v1/generate')) {
      oauthCalls += 1;
      return new Response(
        JSON.stringify({ access_token: `tok-${oauthCalls}`, expires_in: '3599' }),
        { status: 200 }
      );
    }
    if (url.includes('/mpesa/stkpush/v1/processrequest')) {
      return new Response(
        JSON.stringify({
          MerchantRequestID: 'm-1',
          CheckoutRequestID: 'ws_CO_CACHE_TEST_0001',
          ResponseCode: '0',
        }),
        { status: 200 }
      );
    }
    if (url.includes('/mpesa/stkpushquery/v1/query')) {
      return new Response(
        JSON.stringify({ errorCode: '500.001.1001', errorMessage: 'The transaction is being processed' }),
        { status: 500 }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  await createStkPush({ amount: 100, phoneNumber: '254712345678' }, mockFetch, MOCK_ENV);
  const status = await queryStkPushStatus('ws_CO_CACHE_TEST_0001', mockFetch, MOCK_ENV);
  assert.equal(status.status, 'pending');
  assert.equal(oauthCalls, 1, 'OAuth token should be cached between STK Push and status poll');
});

test('supports proxy-forwarded same-origin CORS, safe public donation config, and persisted canonical PDF', async () => {
  // Reverse-proxied Cloud Run / Netlify custom domain same-origin request
  const proxyHeaders = new Headers({
    Origin: 'https://preview-site.run.app',
    'X-Forwarded-Host': 'preview-site.run.app',
    'X-Forwarded-Proto': 'https',
  });
  assert.equal(
    resolveRequestOrigin(proxyHeaders, 'http://127.0.0.1:3000/api/donations/stk-push'),
    'https://preview-site.run.app'
  );
  assert.equal(
    isAllowedRequestOrigin(
      'https://preview-site.run.app',
      proxyHeaders,
      'http://127.0.0.1:3000/api/donations/stk-push',
      {}
    ),
    true
  );
  assert.equal(
    isAllowedRequestOrigin(
      'https://attacker.example',
      proxyHeaders,
      'http://127.0.0.1:3000/api/donations/stk-push',
      {}
    ),
    false
  );

  // Public config never leaks secret credentials
  const unconfigured = getPublicDonationConfig({ MPESA_PUBLIC_TILL: '123456' });
  assert.equal(unconfigured.stkReady, false);
  assert.deepEqual(unconfigured.manualPay, {
    till: '123456',
    paybill: null,
    account: null,
    phone: null,
  });

  const configured = getPublicDonationConfig(MOCK_ENV);
  assert.equal(configured.stkReady, true);
  assert.equal(configured.environment, 'sandbox');
  assert.equal('consumerKey' in configured, false);
  assert.equal('passkey' in configured, false);

  const cfgRes = await configHandler(
    new Request('https://edreanochieng.netlify.app/api/donations/config', {
      method: 'GET',
      headers: { Origin: 'https://edreanochieng.netlify.app' },
    })
  );
  assert.equal(cfgRes.status, 200);
  const cfgJson = await cfgRes.json();
  assert.equal(typeof cfgJson.stkReady, 'boolean');

  // Verify permanent research paper PDF and papers.json reference exist on disk
  const papers = JSON.parse(fs.readFileSync(path.join(ROOT, 'papers.json'), 'utf8'));
  assert.ok(Array.isArray(papers) && papers.length >= 1);
  const pdfRelPath = papers[0].pdfUrl.replace(/^\//, '');
  const pdfFullPath = path.join(ROOT, pdfRelPath);
  assert.ok(fs.existsSync(pdfFullPath), `Expected PDF to exist at ${pdfFullPath}`);
  const header = fs.readFileSync(pdfFullPath).subarray(0, 5).toString('utf8');
  assert.equal(header, '%PDF-');
});
