# Edrean's Portfolio Backend

A Node.js/Express backend service for handling contact form submissions with email functionality.

## Features

- ✅ Contact form submission handling
- ✅ Email validation and security
- ✅ CORS support for frontend integration
- ✅ Multiple email provider support (Gmail, SendGrid, SMTP)
- ✅ Automatic confirmation emails to users
- ✅ Error handling and logging
- ✅ Security headers with Helmet
- ✅ Request logging with Morgan

## Prerequisites

- Node.js 18+
- npm or yarn
- Email provider account (Gmail, SendGrid, or SMTP service)

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your configuration:

```bash
cp .env.example .env
```

#### Gmail Setup (Recommended for testing)

1. Go to [myaccount.google.com/app-passwords](https://myaccount.google.com/app-passwords)
2. Select "Mail" and "Windows Computer" (or your device)
3. Google will generate a 16-character app password
4. Add to `.env`:
   ```
   EMAIL_PROVIDER=gmail
   GMAIL_USER=your-email@gmail.com
   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
   ```

#### SendGrid Setup (Production)

1. Sign up at [sendgrid.com](https://sendgrid.com)
2. Generate an API key from settings
3. Add to `.env`:
   ```
   EMAIL_PROVIDER=sendgrid
   SENDGRID_API_KEY=your-sendgrid-api-key
   ```

### 3. Start Development Server

```bash
npm run dev
```

Server will run on `http://localhost:5000`

### 4. Start Production Server

```bash
npm start
```

## API Endpoints

### POST /api/contact

Submit a contact form message.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "subject": "Project Inquiry",
  "message": "I'd like to discuss a web development project..."
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Your message has been sent successfully! I will get back to you soon."
}
```

**Response (Error):**
```json
{
  "success": false,
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```

### GET /api/contact/health

Check if the contact service is operational.

**Response:**
```json
{
  "status": "OK",
  "service": "contact-form",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### GET /api/health

Health check for the entire backend service.

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### POST /api/donations/stk-push

Starts a Safaricom M-Pesa STK Push for a whole-number amount in KSh and a Kenyan phone number.

**Request Body:**
```json
{
  "amount": 500,
  "phoneNumber": "0712345678"
}
```

The API responds with `202` when Safaricom accepts the prompt request. This means the prompt was sent, not that the donation was paid. The donor must complete the request on their phone and wait for M-Pesa's confirmation.

### POST /api/donations/callback

Callback URL for Daraja STK Push results. Set `MPESA_CALLBACK_URL` to this endpoint on a publicly reachable HTTPS backend. The current callback handler validates and acknowledges Daraja's callback, but does not persist a transaction ledger or provide a payment-status lookup. Do not treat a browser response or callback acknowledgement as proof of payment.

## M-Pesa Daraja Setup

1. Create a Daraja app and obtain its Consumer Key and Consumer Secret from the [Safaricom Daraja developer portal](https://developer.safaricom.co.ke/).
2. Copy `.env.example` to `.env`. Add the credentials, shortcode, passkey, and a public HTTPS callback URL. Keep real credentials in `.env` or your hosting provider's secret store; never commit them.
3. Keep `MPESA_ENV=sandbox` while testing. Use `MPESA_ENV=production` only after Safaricom has enabled your production shortcode and credentials.
4. Choose `MPESA_TRANSACTION_TYPE=CustomerPayBillOnline` for a PayBill shortcode or `CustomerBuyGoodsOnline` for a Till. For a Till, set `MPESA_PARTY_B` to the Till number and `MPESA_SHORTCODE` to the business shortcode Safaricom specifies for STK Push.
5. Set `FRONTEND_URL` to the exact frontend origins allowed to call the API, comma-separated if needed. For GitHub Pages, the origin is `https://a-eddie.github.io` (the repository path is not part of the origin).

The site uses the STK Push API documented in the [Safaricom Daraja API reference](https://developer.safaricom.co.ke/apis/MpesaExpressSimulate). This integration initiates prompts, but transaction persistence, reconciliation, and verified payment-status reporting still need to be added before using the callback as a donation ledger.

## Frontend Integration

Update your HTML form to POST to the backend:

```html
<form id="contactForm" action="http://localhost:5000/api/contact" method="POST">
  <input type="text" name="name" required />
  <input type="email" name="email" required />
  <input type="text" name="subject" required />
  <textarea name="message" required></textarea>
  <button type="submit">Send Message</button>
</form>
```

Or using fetch:

```javascript
const formData = {
  name: document.getElementById('name').value,
  email: document.getElementById('email').value,
  subject: document.getElementById('subject').value,
  message: document.getElementById('message').value,
};

fetch('http://localhost:5000/api/contact', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(formData),
})
  .then((res) => res.json())
  .then((data) => {
    if (data.success) {
      console.log('Message sent!');
    } else {
      console.log('Errors:', data.errors);
    }
  });
```

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Environment mode | `development` or `production` |
| `FRONTEND_URL` | Comma-separated CORS-allowed frontend origins | `http://localhost:5143,https://a-eddie.github.io` |
| `EMAIL_PROVIDER` | Email service provider | `gmail`, `sendgrid`, `smtp` |
| `GMAIL_USER` | Gmail account email | `your-email@gmail.com` |
| `GMAIL_APP_PASSWORD` | Gmail app-specific password | `xxxx xxxx xxxx xxxx` |
| `SENDGRID_API_KEY` | SendGrid API key | `SG.xxxxxxxxxxxxx` |
| `EMAIL_FROM` | Sender email address | `noreply@edrean.dev` |
| `EMAIL_TO` | Recipient email address | `edreanochieng@gmail.com` |
| `MPESA_ENV` | Daraja environment | `sandbox` or `production` |
| `MPESA_CONSUMER_KEY` | Daraja application consumer key | Set privately |
| `MPESA_CONSUMER_SECRET` | Daraja application consumer secret | Set privately |
| `MPESA_SHORTCODE` | PayBill code or Safaricom-provided business shortcode | Set privately |
| `MPESA_PASSKEY` | STK Push passkey | Set privately |
| `MPESA_PARTY_B` | Optional Till number; defaults to `MPESA_SHORTCODE` | Set privately |
| `MPESA_TRANSACTION_TYPE` | PayBill or Till transaction type | `CustomerPayBillOnline` |
| `MPESA_CALLBACK_URL` | Public HTTPS URL for the STK callback endpoint | `/api/donations/callback` |

## Validation Rules

- **name**: 2-100 characters, required
- **email**: Valid email format, required
- **subject**: 3-200 characters, required
- **message**: 10-5000 characters, required

## Security Features

- CORS protection
- Request validation with express-validator
- HTML escaping in email content
- Helmet security headers
- Rate limiting ready (can be added)
- Environment variable protection

## Deployment

### Deploy to Heroku

1. Create Heroku account and install CLI
2. `heroku login`
3. `heroku create your-app-name`
4. Set environment variables:
   ```bash
   heroku config:set GMAIL_USER=your-email@gmail.com
   heroku config:set GMAIL_APP_PASSWORD=your-app-password
   heroku config:set FRONTEND_URL=https://yourdomain.com
   ```
5. `git push heroku main`

### Deploy to Other Platforms

Works with Vercel, Railway, Render, AWS, DigitalOcean, etc. Ensure:
- Environment variables are configured
- NODE_ENV is set appropriately
- FRONTEND_URL points to your production domain

## Troubleshooting

**Email not sending:**
- Check `.env` variables are set correctly
- Verify Gmail app password is 16 characters (with spaces)
- Ensure Gmail account allows "Less secure apps" or use app password
- Check spam/promotions folder

**CORS errors:**
- Update `FRONTEND_URL` in `.env` to match your frontend domain
- Ensure frontend is making POST requests to correct endpoint

**Form not submitting:**
- Check browser console for network errors
- Verify backend is running (`npm run dev`)
- Check that form action URL is correct

## License

MIT
