import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import contactRoutes from './routes/contact.js';
import donationRoutes from './routes/donations.js';
import { resolveAllowedOrigins } from './utils/mpesaService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const allowedOrigins = resolveAllowedOrigins(process.env);

// ── MIDDLEWARE ──
app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(morgan('dev'));
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const host = req.header('X-Forwarded-Host') || req.header('Host');
    let isSameOrigin = false;
    if (origin && host) {
      try {
        isSameOrigin = new URL(origin).host === host;
      } catch {
        isSameOrigin = false;
      }
    }
    const allowed = !origin || isSameOrigin || allowedOrigins.includes(origin);
    callback(null, {
      origin: allowed,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
      credentials: true,
    });
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// ── ROUTES (before static files) ──
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/landing.html');
});

app.get('/main', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

app.get('/game', (req, res) => {
  res.sendFile(__dirname + '/game.html');
});

app.get('/donate', (req, res) => {
  res.sendFile(__dirname + '/donate.html');
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  res.type('application/javascript');
  res.sendFile(__dirname + '/sw.js');
});

app.get('/manifest.webmanifest', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('application/manifest+json');
  res.sendFile(__dirname + '/manifest.webmanifest');
});

// ── API ROUTES ──
app.use('/api/contact', contactRoutes);
app.use('/api/donations', donationRoutes);

// ── STATIC FILES ──
app.use(express.static(__dirname + '/public'));
app.use(express.static(__dirname));

// ── HEALTH CHECK ──
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// ── 404 HANDLER ──
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ── ERROR HANDLER ──
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message,
  });
});

// ── START SERVER ──
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   Edrean's Portfolio Backend           ║
║   Running on port ${PORT}              ║
║   http://localhost:${PORT}             ║
╚════════════════════════════════════════╝
  `);
});
