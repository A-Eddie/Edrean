import nodemailer from 'nodemailer';

export class EmailConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EmailConfigurationError';
  }
}

/**
 * Escape HTML special characters to prevent injection in HTML email bodies.
 */
export const escapeHtml = (text) => {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return String(text ?? '').replace(/[&<>"']/g, (m) => map[m]);
};

/**
 * Strip CR/LF characters from email headers (subject, replyTo, to) to prevent header injection.
 */
export const sanitizeHeaderValue = (value) =>
  String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

/**
 * Check whether the active email provider has credentials configured in the environment.
 */
export const isEmailConfigured = (env = process.env) => {
  const provider = String(env.EMAIL_PROVIDER || 'gmail').trim().toLowerCase();

  if (provider === 'gmail') {
    return Boolean(env.GMAIL_USER?.trim() && env.GMAIL_APP_PASSWORD?.trim());
  }

  if (provider === 'sendgrid') {
    return Boolean(env.SENDGRID_API_KEY?.trim());
  }

  return Boolean(
    env.SMTP_HOST?.trim() && env.SMTP_USER?.trim() && env.SMTP_PASS?.trim()
  );
};

/**
 * Create email transporter based on provider.
 * Supports Gmail, SendGrid, and generic SMTP services.
 */
const createTransporter = (env = process.env) => {
  if (!isEmailConfigured(env)) {
    throw new EmailConfigurationError(
      'Email provider credentials are not configured on the server.'
    );
  }

  const provider = String(env.EMAIL_PROVIDER || 'gmail').trim().toLowerCase();

  if (provider === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: env.GMAIL_USER.trim(),
        pass: env.GMAIL_APP_PASSWORD.trim(),
      },
    });
  }

  if (provider === 'sendgrid') {
    return nodemailer.createTransport({
      host: 'smtp.sendgrid.net',
      port: 587,
      auth: {
        user: 'apikey',
        pass: env.SENDGRID_API_KEY.trim(),
      },
    });
  }

  return nodemailer.createTransport({
    host: env.SMTP_HOST.trim(),
    port: Number(env.SMTP_PORT) || 587,
    secure: env.SMTP_SECURE === 'true',
    auth: {
      user: env.SMTP_USER.trim(),
      pass: env.SMTP_PASS.trim(),
    },
  });
};

/**
 * Send contact form email to site owner.
 */
export const sendContactEmail = async (data, env = process.env) => {
  const name = String(data?.name ?? '').trim();
  const email = sanitizeHeaderValue(data?.email);
  const subject = sanitizeHeaderValue(data?.subject);
  const message = String(data?.message ?? '').trim();

  const transporter = createTransporter(env);

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);

  const mailOptions = {
    from: sanitizeHeaderValue(env.EMAIL_FROM || env.GMAIL_USER || env.SMTP_USER),
    to: sanitizeHeaderValue(env.EMAIL_TO || 'edreanochieng@gmail.com'),
    replyTo: email,
    subject: `New Portfolio Inquiry: ${subject}`,
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #fafaf8; border-radius: 12px;">
        <h2 style="color: #0a0a0a; margin-bottom: 20px; font-size: 24px;">New Message from Your Portfolio</h2>

        <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
          <p style="margin: 0 0 15px 0;"><strong style="color: #0a0a0a;">From:</strong> ${safeName}</p>
          <p style="margin: 0 0 15px 0;"><strong style="color: #0a0a0a;">Email:</strong> <a href="mailto:${safeEmail}" style="color: #d65c42; text-decoration: none;">${safeEmail}</a></p>
          <p style="margin: 0 0 15px 0;"><strong style="color: #0a0a0a;">Subject:</strong> ${safeSubject}</p>
        </div>

        <div style="background: #f5f2f0; padding: 20px; border-radius: 8px; border-left: 3px solid #d65c42; margin-bottom: 20px;">
          <p style="color: #0a0a0a; margin: 0; line-height: 1.6; white-space: pre-wrap;">${safeMessage}</p>
        </div>

        <p style="color: #6b6b6b; font-size: 12px; margin: 0; text-align: center;">
          This email was sent from your portfolio contact form. Reply directly to this email to respond.
        </p>
      </div>
    `,
    text: `
New Message from Your Portfolio

From: ${name}
Email: ${email}
Subject: ${subject}

Message:
${message}
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email send error:', error);
    throw new Error(`Failed to send email: ${error.message}`);
  }
};

/**
 * Send confirmation email to user.
 */
export const sendConfirmationEmail = async (userEmail, userName, env = process.env) => {
  const email = sanitizeHeaderValue(userEmail);
  const name = String(userName ?? '').trim();
  const safeName = escapeHtml(name);

  let transporter;
  try {
    transporter = createTransporter(env);
  } catch (error) {
    return { success: false, error: error.message };
  }

  const mailOptions = {
    from: sanitizeHeaderValue(env.EMAIL_FROM || env.GMAIL_USER || env.SMTP_USER),
    to: email,
    subject: 'Message Received - Edrean Ochieng',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #fafaf8; border-radius: 12px;">
        <h2 style="color: #0a0a0a; margin-bottom: 20px; font-size: 24px;">Thanks for reaching out, ${safeName}!</h2>

        <p style="color: #6b6b6b; line-height: 1.7; margin-bottom: 15px;">
          I've received your message and will get back to you as soon as possible. I typically respond within 24-48 hours.
        </p>

        <p style="color: #6b6b6b; line-height: 1.7; margin-bottom: 20px;">
          In the meantime, feel free to reach out on any of my social platforms or check out my latest projects on GitHub.
        </p>

        <div style="background: linear-gradient(135deg, #d65c42 0%, #3b5bdb 100%); padding: 2px; border-radius: 8px;">
          <div style="background: white; padding: 15px; border-radius: 6px; text-align: center;">
            <p style="color: #0a0a0a; margin: 0; font-weight: 600;">Let's build something amazing together</p>
          </div>
        </div>

        <p style="color: #6b6b6b; font-size: 12px; margin-top: 20px; text-align: center;">
          Edrean Ochieng &bull; Full-Stack Engineer &bull; Nairobi, Kenya
        </p>
      </div>
    `,
    text: `
Thanks for reaching out, ${name}!

I've received your message and will get back to you as soon as possible. I typically respond within 24-48 hours.

In the meantime, feel free to reach out on any of my social platforms or check out my latest projects on GitHub.

Let's build something amazing together.

Edrean Ochieng
Full-Stack Engineer
Nairobi, Kenya
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Confirmation email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Confirmation email error:', error);
    return { success: false, error: error.message };
  }
};
