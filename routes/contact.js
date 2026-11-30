import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import {
  EmailConfigurationError,
  isEmailConfigured,
  sendConfirmationEmail,
  sendContactEmail,
} from '../utils/emailService.js';
import { checkRateLimit } from '../utils/mpesaService.js';

const router = Router();

/**
 * POST /api/contact
 * Handle contact form submissions
 */
router.post(
  '/',
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Name is required')
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),

    body('email')
      .trim()
      .isEmail()
      .withMessage('Please provide a valid email address')
      .isLength({ max: 254 })
      .withMessage('Email address is too long')
      .normalizeEmail(),

    body('subject')
      .trim()
      .notEmpty()
      .withMessage('Subject is required')
      .isLength({ min: 3, max: 200 })
      .withMessage('Subject must be between 3 and 200 characters'),

    body('message')
      .trim()
      .notEmpty()
      .withMessage('Message is required')
      .isLength({ min: 10, max: 5000 })
      .withMessage('Message must be between 10 and 5000 characters'),
  ],

  async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const rate = checkRateLimit(`contact:${req.ip || 'unknown'}`, {
      maxRequests: 5,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        success: false,
        message: 'Too many messages sent. Please wait a minute and try again.',
      });
    }

    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: errors.array()[0]?.msg || 'Please check the form fields and try again.',
          errors: errors.array().map((err) => ({
            field: err.path || err.param || 'form',
            message: err.msg,
          })),
        });
      }

      const { name, email, subject, message } = req.body;

      await sendContactEmail({ name, email, subject, message });

      // Send confirmation email to sender (non-blocking)
      sendConfirmationEmail(email, name).catch((err) =>
        console.warn('Confirmation email failed (non-critical):', err?.message || err)
      );

      return res.status(200).json({
        success: true,
        message: 'Your message has been sent successfully! I will get back to you soon.',
      });
    } catch (error) {
      if (error instanceof EmailConfigurationError) {
        console.warn('Contact email delivery not configured:', error.message);
        return res.status(503).json({
          success: false,
          message:
            'Email delivery is not configured on this server yet. Please email edreanochieng@gmail.com directly.',
        });
      }

      console.error('Contact form error:', error);
      return res.status(500).json({
        success: false,
        message:
          'There was an error sending your message. Please try again later or email edreanochieng@gmail.com directly.',
      });
    }
  }
);

/**
 * GET /api/contact/health
 * Check if contact service is available
 */
router.get('/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'OK',
    service: 'contact-form',
    configured: isEmailConfigured(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
