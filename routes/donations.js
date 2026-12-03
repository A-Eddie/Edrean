import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import {
  ConfigurationError,
  DarajaError,
  ValidationError,
  checkRateLimit,
  createStkPush,
  getPublicDonationConfig,
  mapDarajaUserMessage,
  normalizeKenyanPhone,
  processStkCallback,
  queryStkPushStatus,
  resolveRequestOrigin,
  verifyCallbackToken,
} from '../utils/mpesaService.js';

export { normalizeKenyanPhone, createStkPush };

const router = Router();

function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

router.get('/config', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json(getPublicDonationConfig(process.env));
});

router.post(
  '/stk-push',
  [
    body('amount')
      .isInt({ min: 1, max: 250000 })
      .withMessage('Enter a whole amount between KSh 1 and KSh 250,000.')
      .toInt(),
    body('phoneNumber')
      .isString()
      .withMessage('Enter a valid Kenyan mobile number.')
      .bail()
      .custom((value) => normalizeKenyanPhone(value) !== null)
      .withMessage('Use a Kenyan number such as 0712345678 or +254712345678.'),
  ],
  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const rate = checkRateLimit(`stk:${clientIp(req)}`, {
      maxRequests: 6,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        message: 'Too many payment requests. Please wait a minute and try again.',
      });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: errors.array()[0].msg,
        errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })),
      });
    }

    try {
      const phoneNumber = normalizeKenyanPhone(req.body.phoneNumber);
      const requestOrigin = resolveRequestOrigin(
        req.headers,
        `${req.protocol}://${req.get('host')}${req.originalUrl}`
      );
      const { checkoutRequestId } = await createStkPush(
        {
          amount: req.body.amount,
          phoneNumber,
        },
        fetch,
        process.env,
        { requestOrigin }
      );

      return res.status(202).json({
        success: true,
        checkoutRequestId,
        message: 'STK Push sent. Complete the payment prompt on your phone.',
      });
    } catch (error) {
      if (error instanceof ConfigurationError) {
        console.error('[M-Pesa Config]', error.message);
        return res.status(503).json({
          message:
            'M-Pesa Express is not configured on this deployment yet. Please try again later.',
        });
      }

      if (error instanceof DarajaError) {
        console.error('[M-Pesa Daraja]', error.code || error.status || 'rejected', error.message);
        return res.status(502).json({
          message: mapDarajaUserMessage(error),
        });
      }

      console.error('[M-Pesa Unexpected]', error);
      return res.status(500).json({
        message: 'The payment request could not be started. Please try again later.',
      });
    }
  }
);

router.get('/status/:checkoutRequestId', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const rate = checkRateLimit(`status:${clientIp(req)}`, {
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ message: 'Too many status checks.' });
  }

  try {
    const result = await queryStkPushStatus(req.params.checkoutRequestId);
    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ message: error.message });
    }
    if (error instanceof ConfigurationError) {
      return res.status(503).json({
        message: 'M-Pesa payment verification is not configured yet.',
      });
    }
    if (error instanceof DarajaError) {
      return res.status(200).json({
        status: 'pending',
        message: 'Still waiting for M-Pesa confirmation…',
      });
    }

    console.error('[M-Pesa Status] Unexpected error:', error);
    return res.status(500).json({
      message: 'Unable to check payment status right now.',
    });
  }
});

router.post('/callback', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const providedToken = typeof req.query?.token === 'string' ? req.query.token : null;
  if (!verifyCallbackToken(providedToken)) {
    console.warn('[M-Pesa Callback] Rejected callback with invalid token.');
    return res.status(401).json({ ResultCode: 1, ResultDesc: 'Unauthorized callback.' });
  }

  try {
    const record = processStkCallback(req.body);
    console.info(
      `[M-Pesa Callback] CheckoutRequestID=${record.checkoutRequestId} ResultCode=${record.resultCode} Status=${record.status}`
    );
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted.' });
  } catch (error) {
    if (error instanceof ValidationError) {
      console.warn('[M-Pesa Callback] Rejected malformed Daraja callback.');
      return res.status(400).json({ ResultCode: 1, ResultDesc: 'Invalid callback.' });
    }

    console.error('[M-Pesa Callback] Unexpected error:', error);
    return res.status(500).json({ ResultCode: 1, ResultDesc: 'Callback error.' });
  }
});

export default router;
