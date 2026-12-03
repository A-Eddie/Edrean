import crypto from 'node:crypto';

export const DEFAULT_HOSTED_ORIGIN = 'https://edreanochieng.netlify.app';
export const DEFAULT_CALLBACK_PATH = '/api/donations/callback';
export const DEFAULT_CALLBACK_URL = `${DEFAULT_HOSTED_ORIGIN}${DEFAULT_CALLBACK_PATH}`;

const DARAJA_BASE_URLS = Object.freeze({
  sandbox: 'https://sandbox.safaricom.co.ke',
  production: 'https://api.safaricom.co.ke',
});

const TRANSACTION_STORE_MAX = 500;
const TRANSACTION_TTL_MS = 30 * 60 * 1000;
const RATE_LIMIT_MAX_BUCKETS = 1000;
const TOKEN_REFRESH_MARGIN_MS = 60 * 1000;
const DEFAULT_TOKEN_TTL_SEC = 3500;

const transactionStore = new Map();
const rateLimitStore = new Map();
const tokenCache = new Map();

export class ConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export class DarajaError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'DarajaError';
    this.code = details.code || null;
    this.status = details.status || null;
  }
}

export class ValidationError extends Error {
  constructor(message, errors = []) {
    super(message);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

export function cleanEnvValue(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function normalizeMpesaEnv(rawValue, shortCode = '') {
  const cleaned = cleanEnvValue(rawValue).toLowerCase();
  if (!cleaned) {
    return shortCode && shortCode !== '174379' ? 'production' : 'sandbox';
  }
  if (cleaned === 'sandbox' || cleaned === 'test' || cleaned === 'dev') {
    return 'sandbox';
  }
  if (cleaned === 'production' || cleaned === 'prod' || cleaned === 'live') {
    return 'production';
  }
  throw new ConfigurationError('MPESA_ENV must be sandbox or production.');
}

export function normalizeTransactionType(rawValue, { shortCode = '', partyB = '' } = {}) {
  const cleaned = cleanEnvValue(rawValue);
  if (!cleaned) {
    return partyB && shortCode && partyB !== shortCode
      ? 'CustomerBuyGoodsOnline'
      : 'CustomerPayBillOnline';
  }
  const lowered = cleaned.toLowerCase().replace(/[\s_-]/g, '');
  if (lowered === 'customerpaybillonline' || lowered === 'paybill') {
    return 'CustomerPayBillOnline';
  }
  if (
    lowered === 'customerbuygoodsonline' ||
    lowered === 'buygoods' ||
    lowered === 'till' ||
    lowered === 'tillnumber'
  ) {
    return 'CustomerBuyGoodsOnline';
  }
  throw new ConfigurationError('MPESA_TRANSACTION_TYPE is not supported.');
}

export function normalizeKenyanPhone(value) {
  if (typeof value !== 'string') return null;

  const phone = value.trim().replace(/[\s()-]/g, '').replace(/^\+/, '');
  if (/^0[17]\d{8}$/.test(phone)) return `254${phone.slice(1)}`;
  if (/^254[17]\d{8}$/.test(phone)) return phone;
  if (/^[17]\d{8}$/.test(phone)) return `254${phone}`;
  return null;
}

export function maskPhoneNumber(phone) {
  if (typeof phone !== 'string' || phone.length < 7) return '***';
  return `${phone.slice(0, 4)}****${phone.slice(-3)}`;
}

export function isValidCheckoutRequestId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(value.trim());
}

export function validateDonationInput(rawBody = {}) {
  const errors = [];
  const rawAmount = rawBody?.amount;
  const parsedAmount =
    typeof rawAmount === 'number'
      ? rawAmount
      : typeof rawAmount === 'string' && /^\d+$/.test(rawAmount.trim())
        ? Number(rawAmount.trim())
        : NaN;

  if (!Number.isInteger(parsedAmount) || parsedAmount < 1 || parsedAmount > 250000) {
    errors.push({
      field: 'amount',
      message: 'Enter a whole amount between KSh 1 and KSh 250,000.',
    });
  }

  const normalizedPhone = normalizeKenyanPhone(
    typeof rawBody?.phoneNumber === 'string' ? rawBody.phoneNumber : ''
  );
  if (!normalizedPhone) {
    errors.push({
      field: 'phoneNumber',
      message: 'Use a Kenyan number such as 0712345678 or +254712345678.',
    });
  }

  if (errors.length > 0) {
    throw new ValidationError(errors[0].message, errors);
  }

  return {
    amount: parsedAmount,
    phoneNumber: normalizedPhone,
  };
}

function normalizeOrigin(raw) {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function readHeader(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') {
    return String(headers.get(name) || '').trim();
  }
  const target = name.toLowerCase();
  for (const [key, val] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return Array.isArray(val) ? String(val[0] || '').trim() : String(val || '').trim();
    }
  }
  return '';
}

export function resolveRequestOrigin(headers, rawUrl = '') {
  const forwardedHost = readHeader(headers, 'x-forwarded-host').split(',')[0]?.trim();
  const host = forwardedHost || readHeader(headers, 'host').split(',')[0]?.trim();
  const forwardedProto = readHeader(headers, 'x-forwarded-proto').split(',')[0]?.trim().toLowerCase();

  if (host) {
    let proto = forwardedProto;
    if (!proto && rawUrl) {
      try {
        proto = new URL(rawUrl).protocol.replace(/:$/, '').toLowerCase();
      } catch {
        proto = '';
      }
    }
    if (proto !== 'http' && proto !== 'https') {
      proto = /^localhost(?::|$)|^127\.0\.0\.1(?::|$)/i.test(host) ? 'http' : 'https';
    }
    const candidate = normalizeOrigin(`${proto}://${host}`);
    if (candidate) return candidate;
  }

  if (rawUrl) {
    return normalizeOrigin(rawUrl);
  }

  return null;
}

export function resolveAllowedOrigins(env = process.env) {
  const origins = new Set([
    DEFAULT_HOSTED_ORIGIN,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  const candidates = [
    ...(env.FRONTEND_URL ? String(env.FRONTEND_URL).split(',') : []),
    env.PUBLIC_APP_URL,
    env.URL,
    env.DEPLOY_PRIME_URL,
  ];

  for (const candidate of candidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized) origins.add(normalized);
  }

  return Array.from(origins);
}

export function isAllowedRequestOrigin(origin, headers, rawUrl = '', env = process.env) {
  if (!origin) return true;

  let originUrl;
  try {
    originUrl = new URL(origin);
    if (originUrl.protocol !== 'https:' && originUrl.protocol !== 'http:') return false;
  } catch {
    return false;
  }

  const allowed = resolveAllowedOrigins(env);
  if (allowed.includes(originUrl.origin)) return true;

  const originHost = originUrl.host.toLowerCase();
  const candidateHosts = [
    readHeader(headers, 'x-forwarded-host').split(',')[0]?.trim().toLowerCase(),
    readHeader(headers, 'host').split(',')[0]?.trim().toLowerCase(),
  ].filter(Boolean);

  if (rawUrl) {
    try {
      candidateHosts.push(new URL(rawUrl).host.toLowerCase());
    } catch {
      // ignore unparseable rawUrl
    }
  }

  return candidateHosts.includes(originHost);
}

function isDisallowedCallbackHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host === '::1' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (/^127\./.test(host)) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (/^0\./.test(host)) return true;
  return false;
}

function isUsablePublicHttpsOrigin(candidate) {
  const normalized = normalizeOrigin(candidate);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return null;
    if (isDisallowedCallbackHost(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function resolveCallbackUrl(env = process.env, requestOrigin = null) {
  let rawCallback = cleanEnvValue(env.MPESA_CALLBACK_URL);

  if (!rawCallback) {
    const envSite = cleanEnvValue(env.PUBLIC_APP_URL) || cleanEnvValue(env.URL);
    const origin =
      normalizeOrigin(envSite) ||
      isUsablePublicHttpsOrigin(requestOrigin) ||
      DEFAULT_HOSTED_ORIGIN;
    rawCallback = `${origin}${DEFAULT_CALLBACK_PATH}`;
  }

  let parsed;
  try {
    parsed = new URL(rawCallback);
  } catch {
    throw new ConfigurationError('MPESA_CALLBACK_URL must be a valid public HTTPS URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new ConfigurationError('MPESA_CALLBACK_URL must use HTTPS.');
  }

  if (isDisallowedCallbackHost(parsed.hostname)) {
    throw new ConfigurationError(
      'MPESA_CALLBACK_URL must point to a publicly reachable HTTPS host (e.g. https://edreanochieng.netlify.app/api/donations/callback).'
    );
  }

  const secret = cleanEnvValue(env.MPESA_CALLBACK_SECRET);
  if (secret && !parsed.searchParams.has('token')) {
    parsed.searchParams.set('token', secret);
  }

  return parsed.toString();
}

export function getDarajaConfig(env = process.env, { requestOrigin = null } = {}) {
  const required = [
    'MPESA_CONSUMER_KEY',
    'MPESA_CONSUMER_SECRET',
    'MPESA_SHORTCODE',
    'MPESA_PASSKEY',
  ];
  const missing = required.filter((name) => !cleanEnvValue(env[name]));
  if (missing.length) {
    throw new ConfigurationError(`Missing Daraja configuration: ${missing.join(', ')}`);
  }

  const shortCode = cleanEnvValue(env.MPESA_SHORTCODE);
  if (!/^\d{5,7}$/.test(shortCode)) {
    throw new ConfigurationError('MPESA_SHORTCODE must contain 5 to 7 digits.');
  }

  const partyB = cleanEnvValue(env.MPESA_PARTY_B) || shortCode;
  if (!/^\d{5,7}$/.test(partyB)) {
    throw new ConfigurationError('MPESA_PARTY_B must contain 5 to 7 digits.');
  }

  const environment = normalizeMpesaEnv(env.MPESA_ENV, shortCode);
  const transactionType = normalizeTransactionType(env.MPESA_TRANSACTION_TYPE, {
    shortCode,
    partyB,
  });
  const callbackUrl = resolveCallbackUrl(env, requestOrigin);

  return {
    environment,
    consumerKey: cleanEnvValue(env.MPESA_CONSUMER_KEY),
    consumerSecret: cleanEnvValue(env.MPESA_CONSUMER_SECRET),
    shortCode,
    partyB,
    passkey: cleanEnvValue(env.MPESA_PASSKEY),
    callbackUrl,
    transactionType,
    apiBaseUrl: DARAJA_BASE_URLS[environment],
  };
}

export function getPublicDonationConfig(env = process.env) {
  let stkReady = false;
  let environment = null;
  try {
    const config = getDarajaConfig(env);
    stkReady = true;
    environment = config.environment;
  } catch {
    stkReady = false;
  }

  const till = cleanEnvValue(env.MPESA_PUBLIC_TILL);
  const paybill = cleanEnvValue(env.MPESA_PUBLIC_PAYBILL);
  const account = cleanEnvValue(env.MPESA_PUBLIC_ACCOUNT);
  const phone = cleanEnvValue(env.MPESA_PUBLIC_PHONE);

  const manualPay =
    till || paybill || phone
      ? {
          till: till || null,
          paybill: paybill || null,
          account: account || null,
          phone: phone || null,
        }
      : null;

  return {
    stkReady,
    environment,
    manualPay,
  };
}

export function mapDarajaUserMessage(error) {
  const code = String(error?.code || '');
  const status = Number(error?.status || 0);
  const msg = String(error?.message || '').toLowerCase();

  if (status === 401 || code === '404.001.03' || msg.includes('invalid access token')) {
    return 'Safaricom could not authenticate this payment configuration right now. Please try again later.';
  }
  if (code === '400.002.02' || msg.includes('invalid phonenumber') || msg.includes('bad request')) {
    return 'Safaricom rejected the payment details. Double-check your M-Pesa phone number and try again.';
  }
  if (status === 429 || msg.includes('spike arrest') || msg.includes('too many')) {
    return 'M-Pesa is receiving too many requests right now. Wait a few seconds and try again.';
  }
  if (status === 503 || status === 504 || msg.includes('could not be reached')) {
    return 'Safaricom M-Pesa is temporarily unreachable. Please try again in a moment.';
  }
  return 'Safaricom could not start the payment right now. Please try again shortly.';
}

export function getKenyaTimestamp(date = new Date()) {
  const values = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, value])
  );

  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

export function buildStkPassword(shortCode, passkey, timestamp) {
  return Buffer.from(`${shortCode}${passkey}${timestamp}`).toString('base64');
}

async function requestDarajaJson(url, options, fetchImpl, { allowErrorPayload = false } = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      ...options,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'EdreanPortfolio-MPesa/1.0',
        ...(options?.headers || {}),
      },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new DarajaError('Daraja could not be reached.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new DarajaError('Daraja returned an invalid response.', { status: response.status });
  }

  if (allowErrorPayload) {
    return { ok: response.ok, status: response.status, payload };
  }

  if (!response.ok || !payload || payload.errorCode || payload.errorMessage) {
    throw new DarajaError(
      payload?.errorMessage || payload?.ResponseDescription || 'Daraja rejected the request.',
      { code: payload?.errorCode || null, status: response.status }
    );
  }

  return payload;
}

function getTokenCacheKey(config) {
  const digest = crypto
    .createHash('sha256')
    .update(`${config.consumerKey}:${config.consumerSecret}`)
    .digest('hex')
    .slice(0, 16);
  return `${config.environment}:${digest}`;
}

export function clearTokenCache() {
  tokenCache.clear();
}

async function fetchDarajaAccessToken(config, fetchImpl, { forceRefresh = false } = {}) {
  const cacheKey = getTokenCacheKey(config);
  const now = Date.now();
  if (!forceRefresh) {
    const cached = tokenCache.get(cacheKey);
    if (cached && cached.expiresAt > now + TOKEN_REFRESH_MARGIN_MS) {
      return cached.accessToken;
    }
  }

  const authorization = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`
  ).toString('base64');

  const tokenResult = await requestDarajaJson(
    `${config.apiBaseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${authorization}` } },
    fetchImpl
  );

  if (typeof tokenResult.access_token !== 'string' || !tokenResult.access_token) {
    throw new DarajaError('Daraja did not return an access token.');
  }

  const ttlSec = Number(tokenResult.expires_in);
  const validTtlSec = Number.isFinite(ttlSec) && ttlSec > 120 ? ttlSec : DEFAULT_TOKEN_TTL_SEC;
  tokenCache.set(cacheKey, {
    accessToken: tokenResult.access_token,
    expiresAt: now + validTtlSec * 1000,
  });

  return tokenResult.access_token;
}

function isInvalidTokenError(error) {
  return (
    error instanceof DarajaError &&
    (error.status === 401 ||
      error.code === '404.001.03' ||
      String(error.message || '').toLowerCase().includes('invalid access token'))
  );
}

function pruneTransactionStore(now = Date.now()) {
  for (const [id, entry] of transactionStore.entries()) {
    if (now - entry.updatedAt > TRANSACTION_TTL_MS) {
      transactionStore.delete(id);
    }
  }
  while (transactionStore.size >= TRANSACTION_STORE_MAX) {
    const oldestKey = transactionStore.keys().next().value;
    if (!oldestKey) break;
    transactionStore.delete(oldestKey);
  }
}

export function setTransactionRecord(checkoutRequestId, record) {
  const now = Date.now();
  pruneTransactionStore(now);
  const existing = transactionStore.get(checkoutRequestId) || {};
  const next = {
    ...existing,
    ...record,
    checkoutRequestId,
    updatedAt: now,
  };
  transactionStore.set(checkoutRequestId, next);
  return next;
}

export function getTransactionRecord(checkoutRequestId) {
  const entry = transactionStore.get(checkoutRequestId);
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > TRANSACTION_TTL_MS) {
    transactionStore.delete(checkoutRequestId);
    return null;
  }
  return entry;
}

export function clearTransactionStore() {
  transactionStore.clear();
}

export function mapDarajaResultCode(resultCode) {
  const numeric = Number(resultCode);
  if (numeric === 0) {
    return {
      status: 'completed',
      message: 'Payment confirmed. Thank you for supporting Edrean’s work.',
    };
  }
  if (numeric === 1032) {
    return {
      status: 'cancelled',
      message: 'The M-Pesa payment prompt was cancelled on your phone.',
    };
  }
  if (numeric === 1037) {
    return {
      status: 'timeout',
      message: 'The M-Pesa prompt timed out before it was confirmed. Please try again.',
    };
  }
  if (numeric === 1) {
    return {
      status: 'failed',
      message: 'Insufficient M-Pesa balance to complete this payment.',
    };
  }
  if (numeric === 2001) {
    return {
      status: 'failed',
      message: 'An incorrect M-Pesa PIN was entered. Please try again.',
    };
  }
  return {
    status: 'failed',
    message: 'The M-Pesa payment was not completed. Please try again.',
  };
}

export async function createStkPush(
  { amount, phoneNumber },
  fetchImpl = fetch,
  env = process.env,
  options = {}
) {
  const config = getDarajaConfig(env, { requestOrigin: options?.requestOrigin || null });

  const executeStkRequest = async (forceRefresh) => {
    const accessToken = await fetchDarajaAccessToken(config, fetchImpl, { forceRefresh });
    const timestamp = getKenyaTimestamp();
    const password = buildStkPassword(config.shortCode, config.passkey, timestamp);

    return requestDarajaJson(
      `${config.apiBaseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: config.shortCode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: config.transactionType,
          Amount: amount,
          PartyA: phoneNumber,
          PartyB: config.partyB,
          PhoneNumber: phoneNumber,
          CallBackURL: config.callbackUrl,
          AccountReference: 'EdreanWork',
          TransactionDesc: 'Support Work',
        }),
      },
      fetchImpl
    );
  };

  let result;
  try {
    result = await executeStkRequest(false);
  } catch (error) {
    if (isInvalidTokenError(error)) {
      tokenCache.delete(getTokenCacheKey(config));
      result = await executeStkRequest(true);
    } else {
      throw error;
    }
  }

  if (String(result.ResponseCode) !== '0' || !isValidCheckoutRequestId(result.CheckoutRequestID)) {
    throw new DarajaError('Daraja did not accept the STK Push request.');
  }

  const checkoutRequestId = result.CheckoutRequestID.trim();
  setTransactionRecord(checkoutRequestId, {
    status: 'pending',
    amount,
    maskedPhone: maskPhoneNumber(phoneNumber),
    message: 'Prompt sent. Complete the M-Pesa request on your phone.',
  });

  return {
    checkoutRequestId,
    merchantRequestId: result.MerchantRequestID || null,
    customerMessage: result.CustomerMessage || 'Prompt sent. Complete the payment on your phone.',
  };
}

export function verifyCallbackToken(providedToken, env = process.env) {
  const expected = cleanEnvValue(env.MPESA_CALLBACK_SECRET);
  if (!expected) return true;
  if (typeof providedToken !== 'string' || !providedToken) return false;

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(providedToken, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function processStkCallback(payload) {
  const callback = payload?.Body?.stkCallback;
  const hasResultCode =
    typeof callback?.ResultCode === 'number'
      ? Number.isInteger(callback.ResultCode)
      : typeof callback?.ResultCode === 'string' && /^\d+$/.test(callback.ResultCode);

  if (!isValidCheckoutRequestId(callback?.CheckoutRequestID) || !hasResultCode) {
    throw new ValidationError('Invalid callback payload.');
  }

  const checkoutRequestId = callback.CheckoutRequestID.trim();
  const resultCode = Number(callback.ResultCode);
  const mapped = mapDarajaResultCode(resultCode);

  let receiptNumber = null;
  let amount = null;
  const metadataItems = callback.CallbackMetadata?.Item;
  if (Array.isArray(metadataItems)) {
    for (const item of metadataItems) {
      if (item?.Name === 'MpesaReceiptNumber' && typeof item.Value === 'string') {
        receiptNumber = item.Value.trim();
      } else if (item?.Name === 'Amount' && typeof item.Value === 'number') {
        amount = item.Value;
      }
    }
  }

  return setTransactionRecord(checkoutRequestId, {
    status: mapped.status,
    resultCode,
    message: mapped.message,
    receiptNumber,
    amount,
    finalized: true,
  });
}

export async function queryStkPushStatus(checkoutRequestId, fetchImpl = fetch, env = process.env) {
  if (!isValidCheckoutRequestId(checkoutRequestId)) {
    throw new ValidationError('Invalid payment reference.');
  }

  const id = checkoutRequestId.trim();
  const cached = getTransactionRecord(id);
  if (cached?.finalized) {
    return {
      checkoutRequestId: id,
      status: cached.status,
      message: cached.message,
      receiptNumber: cached.receiptNumber || null,
    };
  }

  const config = getDarajaConfig(env);

  const executeStatusQuery = async (forceRefresh) => {
    const accessToken = await fetchDarajaAccessToken(config, fetchImpl, { forceRefresh });
    const timestamp = getKenyaTimestamp();
    const password = buildStkPassword(config.shortCode, config.passkey, timestamp);

    return requestDarajaJson(
      `${config.apiBaseUrl}/mpesa/stkpushquery/v1/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: config.shortCode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: id,
        }),
      },
      fetchImpl,
      { allowErrorPayload: true }
    );
  };

  let { ok, status, payload } = await executeStatusQuery(false);

  if (
    status === 401 ||
    payload?.errorCode === '404.001.03' ||
    String(payload?.errorMessage || '').toLowerCase().includes('invalid access token')
  ) {
    tokenCache.delete(getTokenCacheKey(config));
    ({ ok, status, payload } = await executeStatusQuery(true));
  }

  // Safaricom returns 500.001.1001 ("The transaction is being processed") while the user has not yet entered their PIN.
  const errorMsg = String(payload?.errorMessage || '').toLowerCase();
  if (
    payload?.errorCode === '500.001.1001' ||
    errorMsg.includes('being processed') ||
    errorMsg.includes('still under processing')
  ) {
    return {
      checkoutRequestId: id,
      status: 'pending',
      message: 'Waiting for you to complete the M-Pesa prompt on your phone…',
      receiptNumber: null,
    };
  }

  if (!ok || !payload || payload.errorCode) {
    throw new DarajaError(payload?.errorMessage || 'Could not verify payment status.', {
      code: payload?.errorCode || null,
      status,
    });
  }

  if (payload.ResultCode === undefined || payload.ResultCode === null) {
    return {
      checkoutRequestId: id,
      status: 'pending',
      message: 'Waiting for M-Pesa confirmation…',
      receiptNumber: null,
    };
  }

  const mapped = mapDarajaResultCode(payload.ResultCode);
  const record = setTransactionRecord(id, {
    status: mapped.status,
    resultCode: Number(payload.ResultCode),
    message: mapped.message,
    finalized: true,
  });

  return {
    checkoutRequestId: id,
    status: record.status,
    message: record.message,
    receiptNumber: record.receiptNumber || null,
  };
}

export function checkRateLimit(key, { maxRequests = 6, windowMs = 60_000 } = {}) {
  const now = Date.now();
  if (rateLimitStore.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [k, timestamps] of rateLimitStore.entries()) {
      const recent = timestamps.filter((t) => now - t < windowMs);
      if (recent.length === 0) rateLimitStore.delete(k);
      else rateLimitStore.set(k, recent);
    }
  }

  const existing = (rateLimitStore.get(key) || []).filter((t) => now - t < windowMs);
  if (existing.length >= maxRequests) {
    rateLimitStore.set(key, existing);
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - existing[0])) / 1000) };
  }

  existing.push(now);
  rateLimitStore.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

export function clearRateLimitStore() {
  rateLimitStore.clear();
}
