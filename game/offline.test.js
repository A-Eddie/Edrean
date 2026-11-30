import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectStandaloneMode, detectIOS, OFFLINE_CACHE_NAME } from './offline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('manifest.webmanifest meets PWA installability and icon requirements', () => {
  const manifestPath = path.join(ROOT, 'manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath), 'manifest.webmanifest should exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, '/game');
  assert.equal(manifest.start_url, '/game');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name && manifest.name.length > 0);
  assert.ok(manifest.short_name && manifest.short_name.length <= 12, 'short_name must be <= 12 chars');
  assert.ok(manifest.theme_color);
  assert.ok(manifest.background_color);

  const icons = manifest.icons || [];
  const has192Any = icons.some((i) => i.sizes === '192x192' && i.purpose === 'any');
  const has512Any = icons.some((i) => i.sizes === '512x512' && i.purpose === 'any');
  const has512Maskable = icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable');

  assert.ok(has192Any, 'manifest must define a 192x192 any icon');
  assert.ok(has512Any, 'manifest must define a 512x512 any icon');
  assert.ok(has512Maskable, 'manifest must define a separate 512x512 maskable icon');

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  for (const icon of icons) {
    assert.notEqual(icon.purpose, 'any maskable', 'any and maskable must be separate icon entries');
    const rel = decodeURIComponent(icon.src.replace(/^\//, ''));
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `icon file missing on disk: ${icon.src}`);
    if (icon.type === 'image/png') {
      const header = fs.readFileSync(full).subarray(0, 4);
      assert.deepEqual(header, pngSignature, `icon ${icon.src} should be a valid PNG`);
    }
  }

  const appleTouch = path.join(ROOT, 'icons', 'apple-touch-icon.png');
  assert.ok(fs.existsSync(appleTouch), 'apple-touch-icon.png should exist');
  assert.deepEqual(fs.readFileSync(appleTouch).subarray(0, 4), pngSignature);
});

test('sw.js precache manifest references only existing routes and on-disk files', () => {
  const swPath = path.join(ROOT, 'sw.js');
  const swSource = fs.readFileSync(swPath, 'utf8');

  assert.ok(
    swSource.includes(`'${OFFLINE_CACHE_NAME}'`),
    `sw.js cache version should match ${OFFLINE_CACHE_NAME}`
  );

  const arrayMatch = swSource.match(/const PRECACHE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'PRECACHE_ASSETS array should be defined in sw.js');

  const entries = [...arrayMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 20, 'PRECACHE_ASSETS should include game scripts, sprites, and icons');

  const expressRoutes = new Set(['/', '/main', '/game']);
  for (const entry of entries) {
    if (expressRoutes.has(entry)) continue;
    const rel = decodeURIComponent(entry.replace(/^\//, ''));
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Precached asset missing on disk: ${entry} (${rel})`);
  }

  // Ensure every real-world photography asset in src/assets/images is precached
  const assetDir = path.join(ROOT, 'src', 'assets', 'images');
  const imageFiles = fs.readdirSync(assetDir).filter((f) => f.endsWith('.jpg') || f.endsWith('.png'));
  assert.ok(imageFiles.length >= 6, 'Expected photorealistic robotics bay assets');
  for (const file of imageFiles) {
    const expectedPath = `/src/assets/images/${file}`;
    assert.ok(entries.includes(expectedPath), `Game image ${expectedPath} must be precached in sw.js`);
  }
});

test('offline detection helpers accurately classify standalone and iOS environments', () => {
  assert.equal(detectStandaloneMode({ matchMedia: () => ({ matches: true }) }, {}), true);
  assert.equal(detectStandaloneMode({ matchMedia: () => ({ matches: false }) }, { standalone: true }), true);
  assert.equal(detectStandaloneMode({ matchMedia: () => ({ matches: false }) }, { standalone: false }), false);
  assert.equal(detectIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)'), true);
  assert.equal(detectIOS('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0'), false);
});
