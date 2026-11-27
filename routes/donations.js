import { Router } from 'express';
import { body, validationResult } from 'express-validator';

const router = Router();

class ConfigurationError extends Error {}
class DarajaError extends Error {}

export function normalizeKenyanPhone(value) {
  if (typeof value !== 'string') return null;

  const phone = value.trim().replace(/[\s()-]/g, '').replace(/^\+/, '');
  if (/^0[17]\d{8}$/.test(phone)) return `254${phone.slice(1)}`;
  if (/^254[17]\d{8}$/.test(phone)) return phone;
  return null;
}

function getDarajaConfig() {
  const required = [
    'MPESA_CONSUMER_KEY',
    'MPESA_CONSUMER_SECRET',
    'MPESA_SHORTCODE',
    'MPESA_PASSKEY',
    'MPESA_CALLBACK_URL',
  ];
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    throw new ConfigurationError(`Missing Daraja configuration: ${missing.join(', ')}`);
  }

  const environment = (process.env.MPESA_ENV || 'sandbox').trim().toLowerCase();
  if (!['sandbox', 'production'].includes(environment)) {
    throw new ConfigurationError('MPESA_ENV must be sandbox or production.');
  }

  const shortCode = process.env.MPESA_SHORTCODE.trim();
  if (!/^\d{5,6}$/.test(shortCode)) {
    throw new ConfigurationError('MPESA_SHORTCODE must contain 5 or 6 digits.');
  }
  const partyB = process.env.MPESA_PARTY_B?.trim() || shortCode;
  if (!/^\d{5,6}$/.test(partyB)) {
    throw new ConfigurationError('MPESA_PARTY_B must contain 5 or 6 digits.');
  }

  let callbackUrl;
  try {
    callbackUrl = new URL(process.env.MPESA_CALLBACK_URL);
  } catch {
    throw new ConfigurationError('MPESA_CALLBACK_URL must be a valid public HTTPS URL.');
  }
  if (callbackUrl.protocol !== 'https:') {
    throw new ConfigurationError('MPESA_CALLBACK_URL must use HTTPS.');
  }

  const transactionType = process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline';
  if (!['CustomerPayBillOnline', 'CustomerBuyGoodsOnline'].includes(transactionType)) {
    throw new ConfigurationError('MPESA_TRANSACTION_TYPE is not supported.');
  }

  return {
    consumerKey: process.env.MPESA_CONSUMER_KEY,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET,
    shortCode,
    partyB,
    passkey: process.env.MPESA_PASSKEY,
    callbackUrl: callbackUrl.toString(),
    transactionType,
    apiBaseUrl: environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke',
  };
}

function getKenyaTimestamp(date = new Date()) {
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

async function requestDarajaJson(url, options, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, {
      ...options,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new DarajaError('Daraja could not be reached.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new DarajaError('Daraja returned an invalid response.');
  }

  if (!response.ok || !payload || payload.errorCode || payload.errorMessage) {
    throw new DarajaError('Daraja rejected the request.');
  }
  return payload;
}

export async function createStkPush({ amount, phoneNumber }, fetchImpl = fetch) {
  const config = getDarajaConfig();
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

  const timestamp = getKenyaTimestamp();
  const password = Buffer.from(
    `${config.shortCode}${config.passkey}${timestamp}`
  ).toString('base64');
  const result = await requestDarajaJson(
    `${config.apiBaseUrl}/mpesa/stkpush/v1/processrequest`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenResult.access_token}`,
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
        AccountReference: 'DONATION',
        TransactionDesc: 'Donation',
      }),
    },
    fetchImpl
  );

  if (String(result.ResponseCode) !== '0' || !result.CheckoutRequestID) {
    throw new DarajaError('Daraja did not accept the STK Push request.');
  }

  return { checkoutRequestId: result.CheckoutRequestID };
}

router.post(
  '/stk-push',
  [
    body('amount')
      .isInt({ min: 1, max: 250000 })
      .withMessage('Enter an amount between KSh 1 and KSh 250,000.')
      .toInt(),
    body('phoneNumber')
      .isString()
      .withMessage('Enter a valid Kenyan mobile number.')
      .bail()
      .custom((value) => normalizeKenyanPhone(value) !== null)
      .withMessage('Use a Kenyan number such as 0712345678 or +254712345678.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: errors.array()[0].msg,
        errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })),
      });
    }

    try {
      const phoneNumber = normalizeKenyanPhone(req.body.phoneNumber);
      const { checkoutRequestId } = await createStkPush({
        amount: req.body.amount,
        phoneNumber,
      });

      return res.status(202).json({
        success: true,
        checkoutRequestId,
        message: 'STK Push sent. Complete the payment prompt on your phone.',
      });
    } catch (error) {
      if (error instanceof ConfigurationError) {
        console.error(error.message);
        return res.status(503).json({
          message: 'M-Pesa donations are not configured yet. Please try again later.',
        });
      }

      if (error instanceof DarajaError) {
        console.error('Daraja STK Push request failed.');
        return res.status(502).json({
          message: 'Safaricom could not start the payment. Please try again later.',
        });
      }

      console.error('Unexpected donation request error:', error);
      return res.status(500).json({
        message: 'The payment request could not be started. Please try again later.',
      });
    }
  }
);

router.post('/callback', (req, res) => {
  const callback = req.body?.Body?.stkCallback;
  const hasResultCode = typeof callback?.ResultCode === 'number'
    ? Number.isInteger(callback.ResultCode)
    : typeof callback?.ResultCode === 'string' && /^\d+$/.test(callback.ResultCode);
  if (
    typeof callback?.CheckoutRequestID !== 'string'
    || !hasResultCode
  ) {
    console.error('Rejected malformed Daraja callback.');
    return res.status(400).json({ ResultCode: 1, ResultDesc: 'Invalid callback.' });
  }

  console.info(`Daraja STK callback received with result code ${callback.ResultCode}.`);
  return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted.' });
});

export default router;
