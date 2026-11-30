// Circuit Breaker — Procedural PBR Surface Maps & Custom GLSL Shaders
// Generates tileable high-craft CanvasTexture PBR maps (brushed CNC metal, carbon weave,
// corrugated industrial blast walls, diagnostic telemetry displays, tire treads, floor roughness)
// and custom GLSL ShaderMaterials (animated hexagonal Fresnel shield, volumetric light shafts,
// holographic spawn beams, expanding shockwave rings, and scrolling hazard charge corridors).

import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

// ── 1. BRUSHED CNC METAL BUMP + ROUGHNESS MAPS (Panel Seams, Micro-Grain & Hex Bolts) ──
export function createBrushedMetalMaps(maxAnisotropy = 4) {
  const size = 512;
  const { canvas: bCan, ctx: bCtx } = makeCanvas(size, size);
  const { canvas: rCan, ctx: rCtx } = makeCanvas(size, size);

  // Base mid-height bump & satin-metal roughness
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, size, size);

  // Fine horizontal CNC directional brushed grain
  for (let i = 0; i < 1600; i++) {
    const y = (i * 37) % size;
    const x = (i * 97) % size;
    const len = 36 + ((i * 53) % 140);
    const bv = 114 + ((i * 19) % 28);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, len, 1);

    const rv = 98 + ((i * 23) % 48);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, len, 2);
  }

  // Recessed machined armor panel seams
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(10, 10, size - 20, size - 20);
  bCtx.beginPath();
  bCtx.moveTo(10, size * 0.5);
  bCtx.lineTo(size - 10, size * 0.5);
  bCtx.moveTo(size * 0.5, 10);
  bCtx.lineTo(size * 0.5, size - 10);
  bCtx.stroke();

  // Subtle bright chamfer edge along seams (catches specular light)
  bCtx.strokeStyle = '#b8b8b8';
  bCtx.lineWidth = 1.5;
  bCtx.strokeRect(13, 13, size - 26, size - 26);

  // Higher roughness inside crevices + sleek polished highlights along panel edges
  rCtx.strokeStyle = '#d4d4d4';
  rCtx.lineWidth = 4;
  rCtx.strokeRect(10, 10, size - 20, size - 20);
  rCtx.strokeStyle = '#484848';
  rCtx.lineWidth = 2;
  rCtx.strokeRect(16, 16, size - 32, size - 32);

  // Recessed corner hex bolts / CNC rivets
  const rivets = [
    [28, 28], [size - 28, 28], [28, size - 28], [size - 28, size - 28],
    [size * 0.5 - 20, 28], [size * 0.5 + 20, 28],
    [size * 0.5 - 20, size - 28], [size * 0.5 + 20, size - 28],
    [28, size * 0.5 - 20], [28, size * 0.5 + 20],
    [size - 28, size * 0.5 - 20], [size - 28, size * 0.5 + 20],
  ];
  for (const [rx, ry] of rivets) {
    bCtx.fillStyle = '#303030';
    bCtx.beginPath();
    bCtx.arc(rx, ry, 7, 0, Math.PI * 2);
    bCtx.fill();

    bCtx.fillStyle = '#c4c4c4';
    bCtx.beginPath();
    bCtx.arc(rx - 1, ry - 1, 4.2, 0, Math.PI * 2);
    bCtx.fill();

    rCtx.fillStyle = '#444444';
    rCtx.beginPath();
    rCtx.arc(rx, ry, 5, 0, Math.PI * 2);
    rCtx.fill();
  }

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

// ── 2. CARBON-FIBER / STEALTH ARMOR WEAVE BUMP MAP ──
export function createCarbonWeaveBumpMap(maxAnisotropy = 4) {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, size, size);

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const parity = ((x / cell) + (y / cell)) % 2 === 0;
      const grad = parity
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);
      grad.addColorStop(0, '#4a4a4a');
      grad.addColorStop(0.5, '#b6b6b6');
      grad.addColorStop(1, '#4a4a4a');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 3. DEEP RUBBER TIRE TREAD BUMP MAP ──
export function createTireTreadBumpMap(maxAnisotropy = 4) {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = '#363636';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d8d8d8';
  const step = 24;
  for (let x = -step; x < w + step; x += step) {
    // Upper chevron lug
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 14, 8);
    ctx.lineTo(x + 24, h * 0.46);
    ctx.lineTo(x + 10, h * 0.46);
    ctx.closePath();
    ctx.fill();

    // Lower mirrored chevron lug
    ctx.beginPath();
    ctx.moveTo(x + 10, h * 0.54);
    ctx.lineTo(x + 24, h * 0.54);
    ctx.lineTo(x + 14, h - 8);
    ctx.lineTo(x, h - 8);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 4. INDUSTRIAL CORRUGATED STEEL BAY WALL MAPS (Albedo + Bump) ──
export function createIndustrialWallMaps(maxAnisotropy = 4) {
  const size = 512;
  const { canvas: aCan, ctx: aCtx } = makeCanvas(size, size);
  const { canvas: bCan, ctx: bCtx } = makeCanvas(size, size);

  // Dark brushed industrial slate-blue steel wall base
  aCtx.fillStyle = '#252e3a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Vertical corrugated steel ribs
  const ribW = 32;
  for (let x = 0; x < size; x += ribW) {
    const aGrad = aCtx.createLinearGradient(x, 0, x + ribW, 0);
    aGrad.addColorStop(0, '#1d242e');
    aGrad.addColorStop(0.25, '#2f3a48');
    aGrad.addColorStop(0.55, '#394657');
    aGrad.addColorStop(0.85, '#222a35');
    aGrad.addColorStop(1, '#1a2029');
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(x, 0, ribW, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#363636');
    bGrad.addColorStop(0.3, '#c8c8c8');
    bGrad.addColorStop(0.65, '#dadada');
    bGrad.addColorStop(1, '#363636');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, ribW, size);
  }

  // Horizontal heavy structural girts / bolted cross-bands
  for (const hy of [18, 240, 468]) {
    aCtx.fillStyle = '#1b222c';
    aCtx.fillRect(0, hy, size, 28);
    aCtx.fillStyle = '#475669';
    aCtx.fillRect(0, hy + 2, size, 4);

    bCtx.fillStyle = '#e0e0e0';
    bCtx.fillRect(0, hy, size, 28);
    for (let bx = 16; bx < size; bx += 48) {
      aCtx.fillStyle = '#5c6d82';
      aCtx.beginPath();
      aCtx.arc(bx, hy + 14, 4, 0, Math.PI * 2);
      aCtx.fill();

      bCtx.fillStyle = '#ffffff';
      bCtx.beginPath();
      bCtx.arc(bx, hy + 14, 4.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Subtle industrial caution paint stripe along lower wall dado
  aCtx.fillStyle = '#d67a4b';
  aCtx.fillRect(0, 444, size, 12);
  aCtx.fillStyle = '#181f28';
  aCtx.fillRect(0, 456, size, 10);

  // Subtle vertical grime streaks for photoreal grounding
  for (let i = 0; i < 45; i++) {
    const gx = (i * 71) % size;
    const gLen = 80 + ((i * 53) % 240);
    const gGrad = aCtx.createLinearGradient(0, 268, 0, 268 + gLen);
    gGrad.addColorStop(0, 'rgba(8, 12, 18, 0.28)');
    gGrad.addColorStop(1, 'rgba(8, 12, 18, 0)');
    aCtx.fillStyle = gGrad;
    aCtx.fillRect(gx, 268, 6 + (i % 8), gLen);
  }

  const map = new THREE.CanvasTexture(aCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

// ── 5. DIAGNOSTIC SERVER RACK / TELEMETRY CONSOLE SCREEN TEXTURE ──
export function createConsoleScreenTexture(maxAnisotropy = 4) {
  const w = 512;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);

  // Deep terminal navy background
  ctx.fillStyle = '#08131d';
  ctx.fillRect(0, 0, w, h);

  // Subtle CRT scanline grid
  ctx.strokeStyle = 'rgba(82, 196, 160, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, h - 12);
    ctx.stroke();
  }
  for (let y = 24; y < h; y += 28) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(w - 12, y);
    ctx.stroke();
  }

  // Top header bar
  ctx.fillStyle = 'rgba(214, 122, 75, 0.28)';
  ctx.fillRect(14, 14, w - 28, 30);
  ctx.fillStyle = '#f5c06a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('BAY-04 // KINETIC TELEMETRY', 24, 35);
  ctx.fillStyle = '#52c4a0';
  ctx.fillText('ONLINE', w - 94, 35);

  // Left panel: Oscilloscope waveform trace
  ctx.strokeStyle = '#52c4a0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 24; x < 304; x += 4) {
    const t = (x - 24) / 280;
    const y = 132 + Math.sin(t * Math.PI * 6) * 34 * Math.sin(t * Math.PI) + Math.cos(t * Math.PI * 17) * 9;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Secondary copper harmonic wave
  ctx.strokeStyle = '#e88b58';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 24; x < 304; x += 6) {
    const t = (x - 24) / 280;
    const y = 148 + Math.cos(t * Math.PI * 5) * 20;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Right panel: Spectrum diagnostic bar graph
  const bars = [0.72, 0.9, 0.56, 0.84, 0.42, 0.95, 0.68, 0.78];
  bars.forEach((val, idx) => {
    const bx = 326 + idx * 21;
    const bh = Math.round(val * 110);
    ctx.fillStyle = val > 0.86 ? '#f59e0b' : '#52c4a0';
    ctx.fillRect(bx, 186 - bh, 14, bh);
  });

  // Lower status LED matrix
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 5 === 0 ? '#f59e0b' : i % 7 === 0 ? '#ef4444' : '#38bdf8';
    ctx.fillRect(24 + i * 29, 212, 18, 14);
  }

  // Crisp inner bezel frame
  ctx.strokeStyle = '#3d5870';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 6. WEATHERED FLOOR ROUGHNESS VARIATION MAP (Realistic Epoxy/Concrete Specular Pools) ──
export function createFloorRoughnessMap(maxAnisotropy = 4) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);

  // Semi-matte concrete base (~0.76 roughness)
  ctx.fillStyle = '#c4c4c4';
  ctx.fillRect(0, 0, size, size);

  // Soft polished wheel-wear & epoxy sheen patches (lower roughness = realistic overhead reflections!)
  for (let i = 0; i < 28; i++) {
    const cx = ((i * 157 + 41) % size);
    const cy = ((i * 211 + 83) % size);
    const rad = 38 + ((i * 29) % 78);
    const g = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
    const dark = i % 3 === 0 ? 74 : 104;
    g.addColorStop(0, `rgba(${dark},${dark},${dark},0.65)`);
    g.addColorStop(1, 'rgba(196,196,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // High-roughness dusty expansion seams
  ctx.strokeStyle = '#ececec';
  ctx.lineWidth = 4;
  for (let p = 0; p < size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 7. CRISP ROBOTICS TEST BAY FLOOR STENCIL & CALIBRATION COMPASS OVERLAY ──
export function createFloorBayDecalTexture(maxAnisotropy = 4) {
  const w = 1024;
  const h = 640;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Subtle calibration coordinate grid
  ctx.strokeStyle = 'rgba(215, 230, 245, 0.13)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x, h - 22);
    ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(22, y);
    ctx.lineTo(w - 22, y);
    ctx.stroke();
  }

  // Center azimuth calibration rings + tick marks
  const cx = w / 2;
  const cy = h / 2;

  ctx.strokeStyle = 'rgba(214, 122, 75, 0.42)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 196, 160, 0.3)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 154, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 24 precision compass degree ticks around center ring
  ctx.strokeStyle = 'rgba(233, 180, 76, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 6 === 0 ? 78 : 88;
    const outer = i % 6 === 0 ? 110 : 100;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
  }

  // Center crosshairs
  ctx.strokeStyle = 'rgba(220, 232, 245, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy);
  ctx.lineTo(cx + 28, cy);
  ctx.moveTo(cx, cy - 28);
  ctx.lineTo(cx, cy + 28);
  ctx.stroke();

  // Industrial stenciled bay lettering
  ctx.fillStyle = 'rgba(233, 180, 76, 0.46)';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('BAY 04 // KINETIC RANGE', 42, 62);

  ctx.fillStyle = 'rgba(82, 196, 160, 0.38)';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('SECTOR A-09 [LIVE FIRE]', w - 42, h - 38);

  // Corner registration L-brackets
  ctx.strokeStyle = 'rgba(233, 180, 76, 0.62)';
  ctx.lineWidth = 5;
  const m = 20;
  const bLen = 48;
  const corners = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ];
  for (const [bx, by, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(bx + dx * bLen, by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by + dy * bLen);
    ctx.stroke();
  }

  // Perimeter inner safety border
  ctx.strokeStyle = 'rgba(233, 180, 76, 0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 8. ULTRA-SMOOTH RADIAL GLOW SPRITE (Muzzle Flashes, Lens Halos, Dust Motes) ──
export function createRadialGlowTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 244, 224, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 210, 150, 0.22)');
  g.addColorStop(1, 'rgba(255, 190, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── 9. CUSTOM GLSL: ANIMATED HEXAGONAL FRESNEL ENERGY SHIELD (Warden Frontal Barrier) ──
export function createHexShieldMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(0xf6c453) },
      uColorEdge: { value: new THREE.Color(0xfff1b8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      // Exact hexagonal grid edge distance
      float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
      }

      float hexEdge(vec2 uv) {
        vec2 r = vec2(1.0, 1.73205);
        vec2 h = r * 0.5;
        vec2 a = mod(uv, r) - h;
        vec2 b = mod(uv - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        return hexDist(gv);
      }

      void main() {
        vec2 gridUv = vec2(vUv.x * 11.0, vUv.y * 5.5 - uTime * 0.45);
        float d = hexEdge(gridUv);
        float hexLine = smoothstep(0.41, 0.49, d);

        // Travelling upward energy scan band
        float scan = smoothstep(0.0, 0.14, 0.14 - abs(fract(vUv.y - uTime * 0.55) - 0.5));

        // View-dependent Fresnel rim + border containment glow
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndv, 1.85);
        float borderX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x);
        float edgeGlow = (1.0 - borderX) * 0.9 + smoothstep(0.86, 1.0, vUv.y) * 0.6 + smoothstep(0.14, 0.0, vUv.y) * 0.6;

        float pulse = 0.88 + 0.12 * sin(uTime * 5.0);
        float intensity = (0.28 + hexLine * 0.62 + scan * 0.45 + fresnel * 0.85 + edgeGlow) * pulse;
        vec3 col = mix(uColorCore, uColorEdge, clamp(hexLine * 0.55 + fresnel * 0.7 + scan * 0.5, 0.0, 1.0));
        float alpha = clamp(0.24 + hexLine * 0.42 + fresnel * 0.46 + scan * 0.25 + edgeGlow * 0.45, 0.0, 0.92);

        gl_FragColor = vec4(col * intensity, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// ── 10. CUSTOM GLSL: VOLUMETRIC OVERHEAD FLOODLIGHT SHAFT ──
export function createVolumetricShaftMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffd7a3) },
      uOpacity: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Cone tapers softly left/right and fades smoothly from top floodlight (vUv.y=1) to bay floor (vUv.y=0)
        float widthMask = mix(0.26, 0.48, 1.0 - vUv.y);
        float dx = abs(vUv.x - 0.5) / widthMask;
        float horiz = smoothstep(1.0, 0.0, dx);
        horiz = pow(horiz, 1.8);

        float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        // Subtle drifting atmospheric dust wisps inside light cone
        float dust = 0.86 + 0.14 * sin(vUv.y * 14.0 + uTime * 0.9 + vUv.x * 6.0);

        float alpha = horiz * vert * dust * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// ── 11. CUSTOM GLSL: HOLOGRAPHIC ENEMY SPAWN TELEPORT BEAM ──
export function createSpawnBeamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xff5b5b) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float bands = 0.5 + 0.5 * sin(vUv.y * 26.0 - uTime * 16.0);
        float verticalFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float ringFlash = smoothstep(0.7, 1.0, bands);
        vec3 col = mix(uColor, vec3(1.0, 0.88, 0.72), ringFlash * 0.55);
        float alpha = verticalFade * (0.28 + ringFlash * 0.52);
        gl_FragColor = vec4(col * 1.4, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// ── 12. CUSTOM GLSL: EXPANDING 3D GROUND SHOCKWAVE RING (Kills, Dashes, Impacts) ──
export function createShockwaveRingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(0xd67a4b) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        float radius = mix(0.12, 0.96, uProgress);
        float thickness = mix(0.18, 0.055, uProgress);

        float ring = smoothstep(radius - thickness, radius - thickness * 0.2, dist)
                   * smoothstep(radius + thickness * 0.45, radius, dist);
        float fade = pow(1.0 - uProgress, 1.45);
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.9), ring * 0.55);
        float alpha = ring * fade * 0.92;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.6, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// ── 13. CUSTOM GLSL: ANIMATED CHARGER HAZARD TELEGRAPH CORRIDOR ──
export function createChargeLaneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xf59e0b) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        // Forward-scrolling directional chevrons along +X (vUv.x)
        float ySym = abs(vUv.y - 0.5) * 2.0;
        float chev = fract(vUv.x * 7.5 - ySym * 0.55 - uTime * 3.8);
        float stripe = smoothstep(0.45, 0.52, chev) * smoothstep(0.88, 0.80, chev);
        float sideRails = smoothstep(0.78, 0.92, ySym) * smoothstep(1.0, 0.94, ySym);
        float lengthFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float pulse = 0.72 + 0.28 * sin(uTime * 20.0);

        float alpha = (0.14 + stripe * 0.5 + sideRails * 0.75) * lengthFade * pulse;
        vec3 col = mix(uColor, vec3(1.0, 0.86, 0.52), stripe * 0.45 + sideRails * 0.5);
        gl_FragColor = vec4(col * 1.35, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// ── 14. OBSERVATION BAY WINDOW INTERIOR GRADIENT TEXTURE (Architectural Control Room Depth) ──
export function createObservationGlassTexture() {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1d3247');
  grad.addColorStop(0.42, '#43596b');
  grad.addColorStop(0.75, '#d6995b');
  grad.addColorStop(1, '#ffe0ad');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle silhouetted control-room ceiling lamps & desk equipment
  ctx.fillStyle = 'rgba(255, 240, 210, 0.72)';
  ctx.fillRect(28, 12, 68, 8);
  ctx.fillRect(160, 12, 68, 8);
  ctx.fillStyle = 'rgba(14, 22, 32, 0.45)';
  ctx.fillRect(0, h - 22, w, 22);
  ctx.fillRect(42, h - 42, 36, 20);
  ctx.fillRect(178, h - 38, 44, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── 15. CUSTOM GLSL: SOFT FEATHERED PLASMA THRUSTER EXHAUST PLUME ──
// Eliminates sharp paper-cone silhouettes by feathering smoothly along plume length & view-normal Fresnel.
export function createThrusterPlumeMaterial(coreHex = 0x9ef4ff, outerHex = 0x25a8e8) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uIntensity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uOuterColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        // ConeGeometry UV: vUv.y = 0 at circular nozzle base, vUv.y = 1 at exhaust tip
        float axial = smoothstep(1.0, 0.08, vUv.y);
        axial = pow(axial, 1.75);

        // Soft volumetric radial falloff so cone silhouette edges dissolve cleanly
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float radial = pow(ndv, 1.55);

        float flicker = 0.86 + 0.14 * sin(uTime * 42.0 - vUv.y * 16.0);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.65, 0.0, vUv.y) * radial);
        float alpha = axial * radial * flicker * uIntensity;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}
