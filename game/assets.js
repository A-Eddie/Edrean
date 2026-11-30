// Circuit Breaker — Photorealistic Real-World Asset Loader & Sprite Cutout Processor
// Loads overhead studio photography assets and cleanly removes white studio sweep backgrounds
// via corner-seeded flood fill + edge defringing, generating alpha cutouts, drop shadows, and hit-flash masks.

export const ASSET_URLS = {
  floor: '/src/assets/images/arena_robotics_floor_1796051191523.jpg',
  rover: '/src/assets/images/rover_player_topdown_1796051191608.jpg',
  swarmer: '/src/assets/images/drone_swarmer_topdown_1796051193704.jpg',
  sniper: '/src/assets/images/drone_sniper_topdown_1796051191913.jpg',
  charger: '/src/assets/images/drone_charger_topdown_1796051196459.jpg',
  warden: '/src/assets/images/drone_warden_topdown_1796051196735.jpg',
};

const SPRITE_META = {
  rover: { size: 224, rotateRad: 0 },
  swarmer: { size: 192, rotateRad: 0 },
  // Sniper photo nose points left in raw studio capture; rotate 180deg so nose + optical lens face +X
  sniper: { size: 208, rotateRad: Math.PI },
  charger: { size: 224, rotateRad: 0 },
  warden: { size: 240, rotateRad: 0 },
};

const registry = {
  started: false,
  floor: null,
  sprites: {
    rover: null,
    swarmer: null,
    sniper: null,
    charger: null,
    warden: null,
  },
  listeners: new Set(),
};

function notifyLoaded() {
  for (const fn of registry.listeners) {
    try {
      fn();
    } catch {
      // ignore callback errors
    }
  }
}

function buildCutoutSprite(img, size, rotateRad) {
  const work = document.createElement('canvas');
  work.width = size;
  work.height = size;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  if (rotateRad) ctx.rotate(rotateRad);
  ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const total = size * size;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  function isStudioWhite(idx) {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const sat = maxC - minC;
    const lum = (r * 77 + g * 150 + b * 29) >> 8;
    return lum >= 214 && sat <= 30;
  }

  function enqueue(idx) {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (!isStudioWhite(idx)) return;
    isBg[idx] = 1;
    queue[tail++] = idx;
  }

  // Seed flood fill strictly along all 4 perimeter edges so interior white metallic speculars stay 100% intact
  for (let x = 0; x < size; x++) {
    enqueue(x);
    enqueue((size - 1) * size + x);
  }
  for (let y = 1; y < size - 1; y++) {
    enqueue(y * size);
    enqueue(y * size + (size - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % size;
    const y = (idx - x) / size;
    if (x > 0) enqueue(idx - 1);
    if (x + 1 < size) enqueue(idx + 1);
    if (y > 0) enqueue(idx - size);
    if (y + 1 < size) enqueue(idx + size);
  }

  // Zero alpha on background and soften 2px fringe adjacent to background to eliminate white halos on dark concrete
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const idx = y * size + x;
        const o = idx * 4;
        const a = data[o + 3];
        if (a === 0) continue;

        const touchesBg =
          data[(idx - 1) * 4 + 3] === 0 ||
          data[(idx + 1) * 4 + 3] === 0 ||
          data[(idx - size) * 4 + 3] === 0 ||
          data[(idx + size) * 4 + 3] === 0;

        if (!touchesBg) continue;

        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;
        const lum = (r * 77 + g * 150 + b * 29) >> 8;

        if (lum >= 186 && sat <= 36) {
          const factor = Math.max(0, Math.min(1, (226 - lum) / 48));
          data[o + 3] = Math.round(a * factor * (pass === 0 ? 0.55 : 0.72));
          // Gently darken bright studio-sweep fringe pixels so edges blend cleanly into dark concrete
          data[o] = Math.round(r * 0.78);
          data[o + 1] = Math.round(g * 0.78);
          data[o + 2] = Math.round(b * 0.78);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Build crisp pure-white silhouette mask for 50ms impact hit flashes
  const flash = document.createElement('canvas');
  flash.width = size;
  flash.height = size;
  const fctx = flash.getContext('2d');
  if (fctx) {
    fctx.drawImage(work, 0, 0);
    fctx.globalCompositeOperation = 'source-in';
    fctx.fillStyle = '#FFFDF8';
    fctx.fillRect(0, 0, size, size);
  }

  // Build soft grounded drop-shadow silhouette
  const shadow = document.createElement('canvas');
  shadow.width = size;
  shadow.height = size;
  const sctx = shadow.getContext('2d');
  if (sctx) {
    sctx.filter = 'blur(6px)';
    sctx.drawImage(work, 0, 0);
    sctx.filter = 'none';
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    sctx.fillRect(0, 0, size, size);
  }

  return {
    diffuse: work,
    flash,
    shadow,
    size,
  };
}

export function preloadGameAssets(onAssetReady) {
  if (typeof onAssetReady === 'function') {
    registry.listeners.add(onAssetReady);
  }
  if (registry.started || typeof Image === 'undefined') return registry;
  registry.started = true;

  // Load overhead concrete robotics testing bay floor
  const floorImg = new Image();
  floorImg.decoding = 'async';
  floorImg.onload = () => {
    registry.floor = floorImg;
    notifyLoaded();
  };
  floorImg.src = ASSET_URLS.floor;

  // Load and process each overhead studio-lit unit sprite
  Object.entries(SPRITE_META).forEach(([key, meta]) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const processed = buildCutoutSprite(img, meta.size, meta.rotateRad);
      if (processed) {
        registry.sprites[key] = processed;
        notifyLoaded();
      }
    };
    img.src = ASSET_URLS[key];
  });

  return registry;
}

export function getGameAssets() {
  return registry;
}
