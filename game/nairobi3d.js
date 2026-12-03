// Circuit Breaker — AAA 3D Nairobi City Expansion Environment & Warring Task Models
// Procedurally constructs Nairobi CBD at equatorial golden-hour dusk:
// Equatorial sunset sky dome & distant Ngong Hills ridge, fluted KICC with helipad, Kenyan flags & conical
// amphitheater, tapering Britam Tower, stepped Times Tower, GTC skyline complex, Nairobi Expressway viaduct
// with acoustic glass panels, dual-truss gantry sign & multi-part glowing traffic, vibrant Nairobi matatu vans,
// Uhuru Park purple Jacaranda (with fallen petals) & flat-topped Acacia trees, red-and-white Kenyan curbs,
// and composite 3D warring task structures.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PLAY_W_3D, PLAY_D_3D } from './coords3d.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

// ── 1. EQUATORIAL GOLDEN-HOUR DUSK SKY DOME SHADER (BAND-FREE, ZERO TEXTURE OVERHEAD) ──
function createNairobiSkyDome() {
  const geo = new THREE.SphereGeometry(126, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenithColor: { value: new THREE.Color(0x0f1a33) },
      uMidColor: { value: new THREE.Color(0x3a2f4d) },
      uHorizonColor: { value: new THREE.Color(0xd97943) },
      uGlowColor: { value: new THREE.Color(0xffc978) },
      uSunDir: { value: new THREE.Vector3(-0.34, 0.14, -0.93).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGlowColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.15, 1.0);

        // Multi-stop equatorial twilight sky gradient
        float horizonBand = smoothstep(-0.04, 0.22, h);
        float upperBand = smoothstep(0.16, 0.68, h);
        vec3 col = mix(uHorizonColor, uMidColor, horizonBand);
        col = mix(col, uZenithColor, upperBand);

        // Warm low-horizon equatorial afterglow band
        float glowBand = exp(-abs(h - 0.045) * 9.5);
        col += uGlowColor * glowBand * 0.28;

        // Soft golden setting sun halo behind Nairobi skyline
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += uGlowColor * pow(sunAmt, 14.0) * 0.45;
        col += vec3(1.0, 0.94, 0.82) * pow(sunAmt, 140.0) * 0.72;

        // Subtle warm sunset cloud streaks
        float cloudWave = sin(dir.x * 11.0 + dir.z * 5.0) * cos(dir.x * 6.5 - dir.z * 8.0);
        float cloudMask = smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.24, 0.48, h));
        float cloudLit = smoothstep(0.15, 0.8, cloudWave) * cloudMask;
        col = mix(col, vec3(0.95, 0.58, 0.38), cloudLit * 0.22);

        // Ground-hemisphere blend so bottom never flashes bright
        if (dir.y < -0.02) {
          col = mix(col, vec3(0.14, 0.14, 0.21), smoothstep(-0.02, -0.18, dir.y));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, geo, mat };
}

// ── 2. PROCEDURAL NAIROBI CBD ASPHALT INTERSECTION, RED-WHITE KENYAN CURBS & ROUGHNESS MAP ──
function createNairobiRoadTextures(maxAnisotropy = 4) {
  const w = 1024;
  const h = 640;
  const { canvas, ctx } = makeCanvas(w, h);
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(512, 320);

  // Rich weathered Nairobi dark tarmac base
  ctx.fillStyle = '#242932';
  ctx.fillRect(0, 0, w, h);

  // Base asphalt roughness (matte 0.84 with slightly smoother tire-worn lanes & dusk sheen)
  rCtx.fillStyle = 'rgb(218, 218, 218)';
  rCtx.fillRect(0, 0, 512, 320);
  // Subtle damp golden-hour specular lane tracks
  rCtx.fillStyle = 'rgb(160, 160, 160)';
  rCtx.fillRect(190, 0, 132, 320);
  rCtx.fillRect(0, 110, 512, 100);
  // Soft reflective sheen patches near center roundabout
  const sheenGrad = rCtx.createRadialGradient(256, 160, 18, 256, 160, 118);
  sheenGrad.addColorStop(0, 'rgba(115, 115, 115, 0.72)');
  sheenGrad.addColorStop(1, 'rgba(218, 218, 218, 0)');
  rCtx.fillStyle = sheenGrad;
  rCtx.fillRect(120, 40, 272, 240);

  // Asphalt mineral aggregate grain
  for (let i = 0; i < 11000; i++) {
    const x = (i * 97 + (i % 17) * 19) % w;
    const y = (i * 193 + Math.floor(i / 64) * 23) % h;
    const v = 29 + ((i * 31) % 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer paved pedestrian plaza sidewalks framing the 4 corners of the intersection
  const roadHalfW = 160;
  const roadHalfH = 128;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const corners = [
    [0, 0, cx - roadHalfW, cy - roadHalfH],
    [cx + roadHalfW, 0, w - (cx + roadHalfW), cy - roadHalfH],
    [0, cy + roadHalfH, cx - roadHalfW, h - (cy + roadHalfH)],
    [cx + roadHalfW, cy + roadHalfH, w - (cx + roadHalfW), h - (cy + roadHalfH)],
  ];

  for (const [sx, sy, sw, sh] of corners) {
    // Warm Nairobi interlocking cabro paving stones
    ctx.fillStyle = '#3f434a';
    ctx.fillRect(sx, sy, sw, sh);

    ctx.strokeStyle = 'rgba(18, 21, 28, 0.42)';
    ctx.lineWidth = 2;
    for (let px = sx; px <= sx + sw; px += 28) {
      ctx.beginPath();
      ctx.moveTo(px, sy);
      ctx.lineTo(px, sy + sh);
      ctx.stroke();
    }
    for (let py = sy; py <= sy + sh; py += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, py);
      ctx.lineTo(sx + sw, py);
      ctx.stroke();
    }

    // Subtle warm terracotta cabro accent tiles
    for (let px = sx + 28; px < sx + sw - 28; px += 56) {
      for (let py = sy + 28; py < sy + sh - 28; py += 56) {
        ctx.fillStyle = 'rgba(158, 92, 66, 0.22)';
        ctx.fillRect(px + 2, py + 2, 24, 24);
      }
    }

    // Authentic Kenyan alternating red-and-white painted concrete sidewalk curbs!
    const curbW = 10;
    const segLen = 22;
    const drawCurbEdge = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.floor(len / segLen));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        ctx.strokeStyle = s % 2 === 0 ? '#e6e2da' : '#b83c34';
        ctx.lineWidth = curbW;
        ctx.beginPath();
        ctx.moveTo(x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0);
        ctx.lineTo(x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1);
        ctx.stroke();
      }
    };
    drawCurbEdge(sx + 5, sy + 5, sx + sw - 5, sy + 5);
    drawCurbEdge(sx + sw - 5, sy + 5, sx + sw - 5, sy + sh - 5);
    drawCurbEdge(sx + sw - 5, sy + sh - 5, sx + 5, sy + sh - 5);
    drawCurbEdge(sx + 5, sy + sh - 5, sx + 5, sy + 5);

    // Scatter fallen purple Jacaranda petals gently near corner plazas
    for (let p = 0; p < 34; p++) {
      const px = sx + 14 + ((p * 83 + sx) % Math.max(20, sw - 28));
      const py = sy + 14 + ((p * 47 + sy) % Math.max(20, sh - 28));
      ctx.fillStyle = p % 2 === 0 ? 'rgba(154, 108, 214, 0.52)' : 'rgba(190, 146, 242, 0.44)';
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (p % 3) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle amber-gold streetlamp light pools falling onto the tarmac perimeter
  const poolCoords = [
    [120, 185], [120, 455], [904, 185], [904, 455],
  ];
  for (const [lx, ly] of poolCoords) {
    const g = ctx.createRadialGradient(lx, ly, 8, lx, ly, 92);
    g.addColorStop(0, 'rgba(255, 198, 112, 0.16)');
    g.addColorStop(1, 'rgba(255, 198, 112, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Double amber-yellow Kenyan highway center divider lines (N/S and E/W)
  ctx.strokeStyle = 'rgba(240, 185, 62, 0.88)';
  ctx.lineWidth = 4;
  for (const offset of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(cx + offset, 0);
    ctx.lineTo(cx + offset, cy - roadHalfH - 24);
    ctx.moveTo(cx + offset, cy + roadHalfH + 24);
    ctx.lineTo(cx + offset, h);
    ctx.stroke();
  }
  for (const offset of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(0, cy + offset);
    ctx.lineTo(cx - roadHalfW - 24, cy + offset);
    ctx.moveTo(cx + roadHalfW + 24, cy + offset);
    ctx.lineTo(w, cy + offset);
    ctx.stroke();
  }

  // Dashed white lane dividers
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.62)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 16]);
  for (const laneOff of [-78, 78]) {
    ctx.beginPath();
    ctx.moveTo(cx + laneOff, 0);
    ctx.lineTo(cx + laneOff, cy - roadHalfH - 22);
    ctx.moveTo(cx + laneOff, cy + roadHalfH + 22);
    ctx.lineTo(cx + laneOff, h);
    ctx.stroke();
  }
  for (const laneOff of [-64, 64]) {
    ctx.beginPath();
    ctx.moveTo(0, cy + laneOff);
    ctx.lineTo(cx - roadHalfW - 22, cy + laneOff);
    ctx.moveTo(cx + roadHalfW + 22, cy + laneOff);
    ctx.lineTo(w, cy + laneOff);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crisp zebra pedestrian crosswalks on all 4 approaches
  ctx.fillStyle = 'rgba(245, 242, 236, 0.82)';
  for (let x = cx - roadHalfW + 18; x < cx + roadHalfW - 14; x += 26) {
    ctx.fillRect(x, cy - roadHalfH - 26, 14, 25);
    ctx.fillRect(x, cy + roadHalfH + 1, 14, 25);
  }
  for (let y = cy - roadHalfH + 16; y < cy + roadHalfH - 12; y += 24) {
    ctx.fillRect(cx - roadHalfW - 26, y, 25, 13);
    ctx.fillRect(cx + roadHalfW + 1, y, 25, 13);
  }

  // Central Nairobi CBD roundabout tactical ring with subtle Kenyan color accents
  ctx.strokeStyle = 'rgba(240, 185, 62, 0.68)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 240, 234, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle inner plaza compass emblem
  ctx.strokeStyle = 'rgba(82, 206, 166, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp painted road lettering
  ctx.fillStyle = 'rgba(244, 239, 233, 0.56)';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('UHURU HWY', cx - 260, cy - 20);
  ctx.fillText('KICC PLAZA', cx + 260, cy - 20);

  ctx.fillStyle = 'rgba(242, 188, 78, 0.68)';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('NAIROBI CBD // SECTOR 01', cx, cy + 112);

  const colorTex = new THREE.CanvasTexture(canvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = maxAnisotropy;

  const roughTex = new THREE.CanvasTexture(rCanvas);
  roughTex.anisotropy = maxAnisotropy;

  return { colorTex, roughTex };
}

// ── 3. HIGH-DETAIL ILLUMINATED NAIROBI SKYSCRAPER CURTAIN-WALL FACADE TEXTURE ──
function createSkyscraperFacadeTexture(baseHex, mullionHex, warmLitHex, coolLitHex, maxAnisotropy = 4) {
  const w = 512;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical sky reflection gradient across glass curtain wall
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255, 190, 128, 0.16)');
  grad.addColorStop(0.5, 'rgba(98, 146, 204, 0.08)');
  grad.addColorStop(1, 'rgba(18, 22, 34, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const cols = 10;
  const rows = 20;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    // Structural spandrel floor band
    ctx.fillStyle = mullionHex;
    ctx.fillRect(0, r * cellH, w, 5);
    // Warm sunlit metallic floor ledge highlight
    ctx.fillStyle = 'rgba(255, 220, 175, 0.14)';
    ctx.fillRect(0, r * cellH + 5, w, 1.5);

    const floorOccupancy = ((r * 29 + 11) % 100) < 68;
    for (let c = 0; c < cols; c++) {
      const hash = ((r * 41 + c * 79 + 17) * 19) % 100;
      const x = c * cellW + 5;
      const y = r * cellH + 7;
      const ww = cellW - 10;
      const wh = cellH - 10;

      if (r === rows - 1) {
        // Warm illuminated ground lobby glazing
        ctx.fillStyle = warmLitHex;
        ctx.fillRect(x, y, ww, wh);
      } else if (floorOccupancy && hash < 40) {
        ctx.fillStyle = warmLitHex;
        ctx.fillRect(x, y, ww, wh);
        // Subtle interior ceiling band & blind silhouette
        ctx.fillStyle = 'rgba(30, 22, 16, 0.22)';
        ctx.fillRect(x, y, ww, wh * 0.26);
      } else if (floorOccupancy && hash < 58) {
        ctx.fillStyle = coolLitHex;
        ctx.fillRect(x, y, ww, wh);
        ctx.fillStyle = 'rgba(14, 24, 38, 0.22)';
        ctx.fillRect(x, y + wh * 0.65, ww, wh * 0.35);
      } else {
        // Dark dusk reflective glass panel with subtle warm horizon reflection
        ctx.fillStyle = 'rgba(16, 26, 42, 0.86)';
        ctx.fillRect(x, y, ww, wh);
        ctx.fillStyle = 'rgba(255, 176, 108, 0.14)';
        ctx.fillRect(x + 1, y + 1, ww * 0.45, wh * 0.35);
      }
    }
  }

  // Crisp vertical aluminum mullions
  ctx.fillStyle = mullionHex;
  for (let c = 0; c <= cols; c++) {
    ctx.fillRect(c * cellW - 1.5, 0, 3, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 4. KENYAN FLAG TEXTURE (FOR KICC CEREMONIAL FLAGPOLES) ──
function createKenyanFlagTexture(maxAnisotropy = 4) {
  const w = 256;
  const h = 160;
  const { canvas, ctx } = makeCanvas(w, h);

  // Authentic Kenyan horizontal tricolor with white fimbriation
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#f8f6f0';
  ctx.fillRect(0, 46, w, 9);
  ctx.fillStyle = '#b92626';
  ctx.fillRect(0, 55, w, 50);
  ctx.fillStyle = '#f8f6f0';
  ctx.fillRect(0, 105, w, 9);
  ctx.fillStyle = '#146b3a';
  ctx.fillRect(0, 114, w, 46);

  // Stylized central Maasai shield + crossed spears
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.strokeStyle = '#f8f6f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-24, 34);
  ctx.lineTo(24, -34);
  ctx.moveTo(24, 34);
  ctx.lineTo(-24, -34);
  ctx.stroke();

  ctx.fillStyle = '#b92626';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8f6f0';
  ctx.fillRect(-2.5, -24, 5, 48);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 5. VIBRANT NAIROBI MATATU ("NGANYA") LIVERY TEXTURE ──
function createMatatuLiveryTexture(primaryHex, accentHex, routeLabel, maxAnisotropy = 4) {
  const w = 512;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Dynamic diagonal Kenyan matatu street-art racing stripes
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 130);
  ctx.lineTo(w, 84);
  ctx.lineTo(w, 146);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#141922';
  ctx.beginPath();
  ctx.moveTo(0, 178);
  ctx.lineTo(w, 132);
  ctx.lineTo(w, 152);
  ctx.lineTo(0, 198);
  ctx.closePath();
  ctx.fill();

  // Kenyan yellow public-service vehicle safety stripe
  ctx.fillStyle = '#f5be3d';
  ctx.fillRect(0, 206, w, 16);

  // Tinted passenger windows row
  ctx.fillStyle = '#101b29';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(36 + i * 112, 34, 92, 68);
    ctx.fillStyle = 'rgba(255, 210, 148, 0.18)';
    ctx.fillRect(42 + i * 112, 40, 28, 52);
    ctx.fillStyle = '#101b29';
  }

  // Route banner lettering
  ctx.fillStyle = '#fff8ee';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(routeLabel, w * 0.5, 186);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 6. KENYAN HIGHWAY GANTRY SIGNBOARD TEXTURE (NAIROBI EXPRESSWAY · KICC) ──
function createExpresswaySignTexture(maxAnisotropy = 4) {
  const w = 768;
  const h = 192;
  const { canvas, ctx } = makeCanvas(w, h);

  // Authentic deep emerald-green Kenyan highway signboard
  ctx.fillStyle = '#0d5e3b';
  ctx.fillRect(0, 0, w, h);

  // Subtle retroreflective sheen gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#f7f4ee';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Kenyan flag color stripe along bottom edge of gantry sign
  const barW = (w - 40) / 3;
  ctx.fillStyle = '#111111';
  ctx.fillRect(20, h - 32, barW, 10);
  ctx.fillStyle = '#c82d2d';
  ctx.fillRect(20 + barW, h - 32, barW, 10);
  ctx.fillStyle = '#1a9452';
  ctx.fillRect(20 + barW * 2, h - 32, barW, 10);

  ctx.fillStyle = '#fbf8f2';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NAIROBI EXPRESSWAY', w * 0.5, 76);

  ctx.fillStyle = '#ffd978';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('◀ UHURU HWY  ·  KICC CBD  ·  WESTLANDS ▶', w * 0.5, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 7. KICC HELIPAD TEXTURE ──
function createHelipadTexture(maxAnisotropy = 4) {
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = '#4f4640';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#f5be3d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8f4ec';
  ctx.fillRect(82, 68, 22, 120);
  ctx.fillRect(152, 68, 22, 120);
  ctx.fillRect(82, 118, 92, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 8. COMPOSITE KICC (KENYATTA INTERNATIONAL CONVENTION CENTRE) HERO LANDMARK ──
function createKiccLandmark(localMats, animatedFlags, pulsingBeacons) {
  const group = new THREE.Group();

  // Wide two-tier sandstone ceremonial plaza podium
  const lowerPlinth = new THREE.Mesh(new RoundedBoxGeometry(12.2, 0.72, 8.8, 2, 0.08), localMats.sandstone);
  lowerPlinth.position.set(0, 0.36, 0.2);
  const upperPodium = new THREE.Mesh(new RoundedBoxGeometry(10.8, 1.3, 7.4, 2, 0.08), localMats.sandstone);
  upperPodium.position.set(0, 1.32, -0.1);
  // Warm illuminated architectural fascia trim along KICC podium
  const podiumGlow = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.14, 7.5), localMats.warmBeacon);
  podiumGlow.position.set(0, 1.88, -0.1);
  group.add(lowerPlinth, upperPodium, podiumGlow);

  // Colonnade facade ribs across podium front
  const pillarGeo = new THREE.BoxGeometry(0.32, 1.55, 0.34);
  for (let x = -4.6; x <= 4.6; x += 1.15) {
    const pil = new THREE.Mesh(pillarGeo, localMats.terracotta);
    pil.position.set(x, 1.25, 3.72);
    group.add(pil);
  }

  // Twin ceremonial Kenyan flagpoles flanking KICC plaza
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.07, 4.4, 6);
  const flagGeo = new THREE.PlaneGeometry(1.55, 0.96, 6, 1);
  flagGeo.translate(0.78, 0, 0);
  for (const fx of [-3.6, 3.6]) {
    const pole = new THREE.Mesh(poleGeo, localMats.brushedAluminum);
    pole.position.set(fx, 2.2, 4.25);
    const flag = new THREE.Mesh(flagGeo, localMats.kenyanFlag);
    flag.position.set(fx, 3.85, 4.25);
    flag.userData = { baseRotY: 0.25, phase: fx };
    group.add(pole, flag);
    animatedFlags.push(flag);
  }

  // Iconic 28-story cylindrical KICC Tower core
  const towerH = 19.2;
  const towerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.22, 2.4, towerH, 28),
    localMats.kiccTowerFacade
  );
  towerCore.position.set(0, 1.95 + towerH * 0.5, -0.4);
  group.add(towerCore);

  // Horizontal sandstone architectural ring bands accentuating KICC's distinctive cylinder
  for (let r = 0; r < 5; r++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(2.44 - r * 0.03, 2.46 - r * 0.03, 0.24, 24),
      localMats.sandstone
    );
    band.position.set(0, 4.8 + r * 3.55, -0.4);
    group.add(band);
  }

  // 16 Signature vertical fluted terracotta-concrete architectural fins encircling KICC
  const finGeo = new THREE.BoxGeometry(0.24, towerH + 0.3, 0.48);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, localMats.terracotta);
    fin.position.set(Math.cos(a) * 2.34, 1.95 + towerH * 0.5, -0.4 + Math.sin(a) * 2.34);
    fin.rotation.y = -a + Math.PI * 0.5;
    group.add(fin);
  }

  // Iconic flared circular revolving rooftop restaurant & helipad crown saucer
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.15, 1.0, 28), localMats.sandstone);
  neck.position.set(0, 1.95 + towerH + 0.48, -0.4);

  const crownDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.42, 2.95, 0.96, 28), localMats.kiccCrownGlass);
  crownDeck.position.set(0, 1.95 + towerH + 1.44, -0.4);

  const helipadCap = new THREE.Mesh(
    new THREE.CylinderGeometry(3.56, 3.5, 0.3, 28),
    [localMats.terracotta, localMats.helipadTop, localMats.terracotta]
  );
  helipadCap.position.set(0, 1.95 + towerH + 2.04, -0.4);

  // Warm illuminated halo ring around KICC rooftop crown
  const crownGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.5, 0.09, 8, 32),
    localMats.warmBeacon
  );
  crownGlowRing.rotation.x = Math.PI / 2;
  crownGlowRing.position.set(0, 1.95 + towerH + 1.88, -0.4);

  // Central communications spire & pulsing red aviation warning strobe
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 3.8, 8), localMats.darkSteel);
  spire.position.set(0, 1.95 + towerH + 4.05, -0.4);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), localMats.redBeacon);
  strobe.position.set(0, 1.95 + towerH + 5.95, -0.4);
  pulsingBeacons.push(strobe);
  group.add(neck, crownDeck, helipadCap, crownGlowRing, spire, strobe);

  // Adjacent iconic KICC Conical Amphitheater Pavilion (traditional Kenyan hut-inspired roof!)
  const amphiBase = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.55, 1.75, 16), localMats.sandstone);
  amphiBase.position.set(-7.1, 0.88, 0.5);
  const amphiWindowBand = new THREE.Mesh(new THREE.CylinderGeometry(3.42, 3.42, 0.42, 16), localMats.kiccCrownGlass);
  amphiWindowBand.position.set(-7.1, 1.25, 0.5);
  const amphiRoof = new THREE.Mesh(new THREE.ConeGeometry(3.85, 3.6, 16), localMats.terracotta);
  amphiRoof.position.set(-7.1, 3.55, 0.5);
  const amphiCap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.55, 12), localMats.warmBeacon);
  amphiCap.position.set(-7.1, 5.45, 0.5);
  group.add(amphiBase, amphiWindowBand, amphiRoof, amphiCap);

  return group;
}

// ── 9. ICONIC BRITAM TOWER (31-STORY TAPERING TWISTED PRISMATIC GLASS LANDMARK) ──
function createBritamTower(localMats, pulsingBeacons) {
  const group = new THREE.Group();

  // Lobby podium
  const podium = new THREE.Mesh(new RoundedBoxGeometry(5.6, 2.0, 5.6, 2, 0.1), localMats.concreteDark);
  podium.position.y = 1.0;
  group.add(podium);

  // 4 Tapering, subtly rotating glazed prismatic tiers recreating Britam Tower's unmistakable Nairobi silhouette
  const tiers = [
    { h: 6.4, rBot: 2.85, rTop: 2.48, y: 2.0, rot: 0.0 },
    { h: 6.2, rBot: 2.46, rTop: 2.0, y: 8.4, rot: 0.18 },
    { h: 5.8, rBot: 1.98, rTop: 1.42, y: 14.6, rot: 0.36 },
    { h: 4.8, rBot: 1.4, rTop: 0.65, y: 20.4, rot: 0.56 },
  ];
  for (const t of tiers) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 4),
      localMats.glassSapphire
    );
    seg.position.y = t.y + t.h * 0.5;
    seg.rotation.y = Math.PI * 0.25 + t.rot;
    group.add(seg);

    // Metallic cornice band between twisting tiers
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rTop * 1.04, t.rTop * 1.06, 0.22, 4),
      localMats.brushedAluminum
    );
    collar.position.y = t.y + t.h;
    collar.rotation.y = Math.PI * 0.25 + t.rot;
    group.add(collar);
  }

  // Luminous cyan-gold architectural crown accent & signature tall Britam rooftop spire
  const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.88, 0.55, 4), localMats.cyanBeacon);
  crownRing.position.y = 25.4;
  crownRing.rotation.y = Math.PI * 0.25 + 0.56;

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 5.6, 8), localMats.brushedAluminum);
  mast.position.y = 28.3;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), localMats.redBeacon);
  beacon.position.y = 31.15;
  pulsingBeacons.push(beacon);

  group.add(crownRing, mast, beacon);
  return group;
}

// ── 10. COMPOSITE TIMES TOWER & VARIED CBD SKYSCRAPERS ──
function createSkyscraper(spec, localMats, pulsingBeacons) {
  const { w, h, d, mat, trimMat, style = 'stepped', accentMat = localMats.warmBeacon, spire = false } = spec;
  const group = new THREE.Group();

  // Ground lobby podium with illuminated entrance canopy
  const podium = new THREE.Mesh(
    new RoundedBoxGeometry(w + 0.65, 1.8, d + 0.65, 2, 0.08),
    trimMat
  );
  podium.position.y = 0.9;
  const lobbyBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.2, d + 0.7), accentMat);
  lobbyBand.position.y = 1.68;
  group.add(podium, lobbyBand);

  if (style === 'octagonal') {
    // Chamfered sleek glass tower (GTC / Upper Hill style)
    const r = Math.min(w, d) * 0.58;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 8), mat);
    shaft.position.y = 1.8 + h * 0.5;
    const crownH = Math.max(1.8, h * 0.16);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.88, crownH, 8), mat);
    crown.position.y = 1.8 + h + crownH * 0.5;
    const crownGlow = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, 0.08, 6, 16), accentMat);
    crownGlow.rotation.x = Math.PI / 2;
    crownGlow.position.y = 1.8 + h + crownH;
    group.add(shaft, crown, crownGlow);

    if (spire) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 3.2, 6), localMats.darkSteel);
      mast.position.y = 1.8 + h + crownH + 1.6;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), localMats.redBeacon);
      b.position.y = 1.8 + h + crownH + 3.25;
      pulsingBeacons.push(b);
      group.add(mast, b);
    }
    return group;
  }

  // Primary glazed tower shaft with recessed corner pilasters
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  shaft.position.y = 1.8 + h * 0.5;
  group.add(shaft);

  // Mid-height architectural cornice ring
  const midTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.24, d + 0.18), trimMat);
  midTrim.position.y = 1.8 + h * 0.58;
  group.add(midTrim);

  // Stepped setback crown tier
  const crownH = Math.max(1.8, h * 0.2);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, crownH, d * 0.74), mat);
  crown.position.y = 1.8 + h + crownH * 0.5;
  group.add(crown);

  // Luminous rooftop crown trim + mechanical penthouse
  const roofRim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, d * 0.78), trimMat);
  roofRim.position.y = 1.8 + h + crownH + 0.11;
  const crownStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.12, d * 0.76), accentMat);
  crownStrip.position.y = 1.8 + h + crownH - 0.18;
  const hvac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 0.7, d * 0.36), localMats.concreteDark);
  hvac.position.y = 1.8 + h + crownH + 0.55;
  group.add(roofRim, crownStrip, hvac);

  if (spire) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 3.4, 6), localMats.darkSteel);
    mast.position.y = 1.8 + h + crownH + 2.2;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), localMats.redBeacon);
    beacon.position.y = 1.8 + h + crownH + 3.95;
    pulsingBeacons.push(beacon);
    group.add(mast, beacon);
  }

  return group;
}

// ── 11. COMPOSITE UHURU PARK AFRICAN ACACIA & PURPLE JACARANDA TREE ──
function createNairobiTree(variant, localMats, scale = 1) {
  const group = new THREE.Group();

  // Main gnarled trunk + two secondary forked boughs
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.27, 1.9, 7), localMats.treeBark);
  trunk.position.y = 0.95;
  const boughA = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 1.08, 6), localMats.treeBark);
  boughA.position.set(0.38, 1.56, 0.14);
  boughA.rotation.z = -0.58;
  const boughB = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.96, 6), localMats.treeBark);
  boughB.position.set(-0.34, 1.52, -0.16);
  boughB.rotation.z = 0.54;
  group.add(trunk, boughA, boughB);

  const isJacaranda = variant === 'jacaranda';
  const mainMat = isJacaranda ? localMats.jacarandaLeaf : localMats.acaciaLeaf;
  const highlightMat = isJacaranda ? localMats.jacarandaBloom : localMats.acaciaCanopyLight;

  // Sculpted 6-tuft organic foliage canopy (flat-topped East African umbrella acacia / lush flowering jacaranda)
  const tufts = isJacaranda
    ? [
        [0, 2.24, 0, 1.05, 1.18, 0.72, 1.12, mainMat],
        [0.78, 2.02, 0.34, 0.76, 1.15, 0.68, 1.08, highlightMat],
        [-0.72, 2.08, -0.28, 0.74, 1.12, 0.68, 1.05, mainMat],
        [0.18, 2.58, -0.22, 0.68, 1.16, 0.62, 1.1, highlightMat],
        [-0.36, 2.48, 0.44, 0.62, 1.12, 0.62, 1.06, highlightMat],
        [0.42, 1.88, -0.56, 0.58, 1.1, 0.6, 1.04, mainMat],
      ]
    : [
        [0, 2.26, 0, 1.12, 1.62, 0.34, 1.48, mainMat],
        [0.95, 2.12, 0.38, 0.78, 1.48, 0.3, 1.32, highlightMat],
        [-0.88, 2.14, -0.34, 0.76, 1.44, 0.3, 1.28, mainMat],
        [0.14, 2.46, 0.22, 0.72, 1.46, 0.28, 1.34, highlightMat],
        [-0.45, 2.38, 0.52, 0.64, 1.36, 0.28, 1.24, highlightMat],
        [0.52, 2.04, -0.58, 0.62, 1.38, 0.28, 1.22, mainMat],
      ];

  for (const [x, y, z, r, sx, sy, sz, mat] of tufts) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat);
    puff.scale.set(sx, sy, sz);
    puff.position.set(x, y, z);
    puff.rotation.set(x * 0.4, z * 0.6, y * 0.2);
    group.add(puff);
  }

  group.scale.setScalar(scale);
  return group;
}

// ── 12. COMPOSITE NAIROBI BOULEVARD STREETLAMP ──
function createStreetLamp(localMats, assets, rotY = 0) {
  const group = new THREE.Group();
  group.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.42, 8), localMats.concreteDark);
  base.position.y = 0.21;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.105, 4.1, 8), localMats.darkSteel);
  pole.position.y = 2.22;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.1), localMats.darkSteel);
  arm.position.set(0.48, 4.2, 0);
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.14, 0.26, 2, 0.03), localMats.warmBeacon);
  head.position.set(0.96, 4.12, 0);

  const halo = new THREE.Sprite(assets.materials.haloWarm);
  halo.scale.set(1.45, 1.45, 1);
  halo.position.set(0.96, 4.02, 0);

  group.add(base, pole, arm, head, halo);
  return group;
}

// ── 13. AUTHENTIC COMPOSITE NAIROBI MATATU ("NGANYA") VAN (PERIMETER AMBIENT PROP) ──
function createNairobiMatatu(liveryMat, roofHex, localMats) {
  const group = new THREE.Group();
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, metalness: 0.3, roughness: 0.45 });

  // Rounded minibus chassis wrapped with procedural Nairobi graffiti livery
  const hull = new THREE.Mesh(new RoundedBoxGeometry(3.05, 1.06, 1.34, 2, 0.12), liveryMat);
  hull.position.y = 0.82;
  // Roof cap + luggage rack
  const roof = new THREE.Mesh(new RoundedBoxGeometry(2.65, 0.16, 1.18, 2, 0.05), roofMat);
  roof.position.y = 1.4;
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(3.16, 0.22, 1.38, 2, 0.04), localMats.darkSteel);
  bumper.position.y = 0.34;
  // Panoramic front windshield
  const windshield = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.48, 1.16, 2, 0.04), localMats.darkGlass);
  windshield.position.set(1.44, 0.98, 0);
  // Roof route LED light strip
  const routeLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.72), localMats.cyanBeacon);
  routeLed.position.set(1.48, 1.32, 0);

  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8);
  rimGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [[0.98, 0.66], [0.98, -0.66], [-0.98, 0.66], [-0.98, -0.66]]) {
    const w = new THREE.Mesh(wheelGeo, localMats.darkRubber);
    w.position.set(wx, 0.28, wz);
    const rim = new THREE.Mesh(rimGeo, localMats.brushedAluminum);
    rim.position.set(wx, 0.28, wz);
    group.add(w, rim);
  }
  for (const hz of [-0.42, 0.42]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.22), localMats.warmBeacon);
    hl.position.set(1.54, 0.56, hz);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), localMats.redBeacon);
    tl.position.set(-1.54, 0.58, hz);
    group.add(hl, tl);
  }

  group.add(hull, roof, bumper, windshield, routeLed);
  return { group, extraMats: [roofMat] };
}

// ── 14. COMPOSITE ANIMATED EXPRESSWAY VEHICLE (SEDANS & MATATUS WITH HEADLIGHTS & TAILLIGHTS) ──
function createExpresswayVehicle(bodyMat, laneDir, isBus, localMats) {
  const group = new THREE.Group();
  const len = isBus ? 1.85 : 1.25;
  const h = isBus ? 0.62 : 0.36;
  const w = isBus ? 0.66 : 0.56;

  const body = new THREE.Mesh(new RoundedBoxGeometry(len, h, w, 2, 0.08), bodyMat);
  body.position.y = h * 0.5 + 0.08;
  group.add(body);

  if (!isBus) {
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(len * 0.54, 0.26, w * 0.84, 2, 0.05), localMats.darkGlass);
    cabin.position.set(-laneDir * 0.06, h + 0.16, 0);
    group.add(cabin);
  } else {
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(len * 0.84, 0.22, w + 0.02), localMats.darkGlass);
    windowStrip.position.y = h * 0.68 + 0.08;
    group.add(windowStrip);
  }

  const frontX = laneDir * (len * 0.5 + 0.02);
  const rearX = -laneDir * (len * 0.5 + 0.02);
  for (const lz of [-w * 0.3, w * 0.3]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.14), localMats.warmBeacon);
    head.position.set(frontX, 0.28, lz);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.14), localMats.redBeacon);
    tail.position.set(rearX, 0.28, lz);
    group.add(head, tail);
  }

  return group;
}

// ── 15. DISTANT NGONG HILLS SILHOUETTE RIDGE (EQUATORIAL HORIZON DEPTH) ──
function createNgongHillsBackdrop(localMats) {
  const group = new THREE.Group();
  // Soft undulating hills along the northern/western horizon beyond Nairobi CBD
  const hillSpecs = [
    { x: -58, z: -58, r: 22, h: 11.5, sx: 1.55, sz: 0.72 },
    { x: -34, z: -64, r: 25, h: 13.8, sx: 1.6, sz: 0.76 },
    { x: -8, z: -68, r: 28, h: 12.2, sx: 1.7, sz: 0.7 },
    { x: 22, z: -66, r: 24, h: 10.6, sx: 1.65, sz: 0.72 },
    { x: 52, z: -58, r: 26, h: 11.8, sx: 1.55, sz: 0.76 },
  ];
  for (const hs of hillSpecs) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hs.r, hs.h, 12), localMats.ngongHills);
    hill.scale.set(hs.sx, 1, hs.sz);
    hill.position.set(hs.x, hs.h * 0.45 - 0.2, hs.z);
    group.add(hill);
  }
  return group;
}

// ── 16. COMPLETE 3D NAIROBI CITY ENVIRONMENT BUILDER ──
export function createNairobiEnvironment(assets, maxAnisotropy = 4) {
  const envGroup = new THREE.Group();
  const disposableTex = [];
  const disposableMats = [];
  const disposableGeos = [];
  const animatedFlags = [];
  const pulsingBeacons = [];

  // Equatorial Golden-Hour Sky Dome
  const skyDome = createNairobiSkyDome();
  envGroup.add(skyDome.mesh);
  disposableGeos.push(skyDome.geo);
  disposableMats.push(skyDome.mat);

  const { colorTex: roadTex, roughTex: roadRoughTex } = createNairobiRoadTextures(maxAnisotropy);
  const kiccFacadeTex = createSkyscraperFacadeTexture('#a47755', '#6e4933', '#ffdf9e', '#f0ba78', maxAnisotropy);
  const glassWarmTex = createSkyscraperFacadeTexture('#1f3148', '#111b2a', '#ffd485', '#76d4e6', maxAnisotropy);
  const glassBronzeTex = createSkyscraperFacadeTexture('#312724', '#1a1412', '#ffbe6b', '#63d0a8', maxAnisotropy);
  const glassSapphireTex = createSkyscraperFacadeTexture('#1a334e', '#102033', '#ffe0a0', '#79e0ff', maxAnisotropy);
  const expressSignTex = createExpresswaySignTexture(maxAnisotropy);
  const kenyanFlagTex = createKenyanFlagTexture(maxAnisotropy);
  const helipadTex = createHelipadTexture(maxAnisotropy);
  const matatuWestTex = createMatatuLiveryTexture('#1e4b68', '#f28b38', 'CBD · WESTLANDS 46', maxAnisotropy);
  const matatuEastTex = createMatatuLiveryTexture('#3c2142', '#38c79b', 'NGONG RD · KICC 111', maxAnisotropy);
  disposableTex.push(
    roadTex,
    roadRoughTex,
    kiccFacadeTex,
    glassWarmTex,
    glassBronzeTex,
    glassSapphireTex,
    expressSignTex,
    kenyanFlagTex,
    helipadTex,
    matatuWestTex,
    matatuEastTex
  );

  const localMats = {
    earthPark: new THREE.MeshStandardMaterial({ color: 0x263829, roughness: 0.92, metalness: 0.04 }),
    redSoil: new THREE.MeshStandardMaterial({ color: 0x6b3d2b, roughness: 0.94, metalness: 0.04 }),
    outerTarmac: new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.84, metalness: 0.1 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x767c84, roughness: 0.82, metalness: 0.08 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x3c444f, roughness: 0.8, metalness: 0.14 }),
    sandstone: new THREE.MeshStandardMaterial({ color: 0xc99f79, roughness: 0.76, metalness: 0.08 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xb36846, roughness: 0.72, metalness: 0.12 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x25303e, roughness: 0.42, metalness: 0.76 }),
    brushedAluminum: new THREE.MeshStandardMaterial({ color: 0xadb8c4, roughness: 0.34, metalness: 0.78 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x101c2b, roughness: 0.12, metalness: 0.48 }),
    acousticGlass: new THREE.MeshStandardMaterial({
      color: 0x5ca6be,
      transparent: true,
      opacity: 0.46,
      roughness: 0.12,
      metalness: 0.35,
    }),
    darkRubber: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.92, metalness: 0.05 }),
    ngongHills: new THREE.MeshStandardMaterial({ color: 0x2a2740, roughness: 0.96, metalness: 0.02 }),
    kenyanFlag: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kenyanFlagTex,
      side: THREE.DoubleSide,
      roughness: 0.7,
      metalness: 0.04,
    }),
    helipadTop: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: helipadTex,
      roughness: 0.78,
      metalness: 0.08,
    }),
    kiccTowerFacade: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kiccFacadeTex,
      emissive: 0xffc677,
      emissiveMap: kiccFacadeTex,
      emissiveIntensity: 0.38,
      roughness: 0.58,
      metalness: 0.2,
    }),
    kiccCrownGlass: new THREE.MeshStandardMaterial({
      color: 0xffe6bd,
      emissive: 0xffb357,
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.38,
    }),
    glassWarm: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassWarmTex,
      emissive: 0xffd185,
      emissiveMap: glassWarmTex,
      emissiveIntensity: 0.58,
      roughness: 0.22,
      metalness: 0.58,
    }),
    glassBronze: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassBronzeTex,
      emissive: 0xffbc69,
      emissiveMap: glassBronzeTex,
      emissiveIntensity: 0.52,
      roughness: 0.24,
      metalness: 0.56,
    }),
    glassSapphire: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassSapphireTex,
      emissive: 0x89d6ff,
      emissiveMap: glassSapphireTex,
      emissiveIntensity: 0.5,
      roughness: 0.18,
      metalness: 0.68,
    }),
    warmBeacon: new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: 0xffb84d,
      emissiveIntensity: 2.5,
      roughness: 0.18,
      metalness: 0.1,
    }),
    cyanBeacon: new THREE.MeshStandardMaterial({
      color: 0xaef6ff,
      emissive: 0x4ad6e6,
      emissiveIntensity: 2.3,
      roughness: 0.18,
      metalness: 0.12,
    }),
    emeraldBeacon: new THREE.MeshStandardMaterial({
      color: 0x9cf5d0,
      emissive: 0x38d49c,
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.12,
    }),
    redBeacon: new THREE.MeshStandardMaterial({
      color: 0xff6e6e,
      emissive: 0xff3838,
      emissiveIntensity: 3.0,
      roughness: 0.15,
      metalness: 0.1,
    }),
    expressSign: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: expressSignTex,
      emissive: 0xffffff,
      emissiveMap: expressSignTex,
      emissiveIntensity: 0.72,
      roughness: 0.3,
      metalness: 0.12,
    }),
    matatuWest: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: matatuWestTex,
      roughness: 0.34,
      metalness: 0.28,
    }),
    matatuEast: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: matatuEastTex,
      roughness: 0.34,
      metalness: 0.28,
    }),
    treeBark: new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.94, metalness: 0.04 }),
    acaciaLeaf: new THREE.MeshStandardMaterial({ color: 0x1e5231, roughness: 0.88, metalness: 0.04, flatShading: true }),
    acaciaCanopyLight: new THREE.MeshStandardMaterial({ color: 0x2f6d3f, roughness: 0.85, metalness: 0.04, flatShading: true }),
    jacarandaLeaf: new THREE.MeshStandardMaterial({ color: 0x5c36a3, roughness: 0.82, metalness: 0.04, flatShading: true }),
    jacarandaBloom: new THREE.MeshStandardMaterial({ color: 0x855cd0, roughness: 0.78, metalness: 0.04, flatShading: true }),
    roadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      bumpMap: assets.textures.concreteBumpTex,
      bumpScale: 0.04,
      roughnessMap: roadRoughTex,
      roughness: 0.82,
      metalness: 0.16,
    }),
  };
  disposableMats.push(...Object.values(localMats));

  // Distant Ngong Hills horizon backdrop
  envGroup.add(createNgongHillsBackdrop(localMats));

  // Extended outdoor Uhuru Park greenery & urban ground plane
  const surroundGeo = new THREE.PlaneGeometry(300, 300);
  disposableGeos.push(surroundGeo);
  const surroundGround = new THREE.Mesh(surroundGeo, localMats.earthPark);
  surroundGround.rotation.x = -Math.PI / 2;
  surroundGround.position.y = -0.09;
  surroundGround.receiveShadow = true;
  envGroup.add(surroundGround);

  // Extended outer tarmac avenues continuing cleanly beyond the intersection in all 4 directions
  const aveEWGeo = new THREE.PlaneGeometry(180, 11.4);
  const aveNSGeo = new THREE.PlaneGeometry(14.0, 180);
  disposableGeos.push(aveEWGeo, aveNSGeo);

  const aveEW = new THREE.Mesh(aveEWGeo, localMats.outerTarmac);
  aveEW.rotation.x = -Math.PI / 2;
  aveEW.position.y = -0.045;
  aveEW.receiveShadow = true;

  const aveNS = new THREE.Mesh(aveNSGeo, localMats.outerTarmac);
  aveNS.rotation.x = -Math.PI / 2;
  aveNS.position.y = -0.04;
  aveNS.receiveShadow = true;
  envGroup.add(aveEW, aveNS);

  // Kenyan red-soil park planter islands framing Uhuru Park flanks
  const parkStripGeo = new THREE.BoxGeometry(16, 0.14, 10);
  disposableGeos.push(parkStripGeo);
  for (const [px, pz] of [[-21, 14], [21, 14], [-22, -13], [22, -13]]) {
    const planter = new THREE.Mesh(parkStripGeo, localMats.redSoil);
    planter.position.set(px, -0.01, pz);
    envGroup.add(planter);
  }

  // Main playable Nairobi CBD intersection tarmac surface
  const playFloorGeo = new THREE.PlaneGeometry(PLAY_W_3D + 2.4, PLAY_D_3D + 2.4);
  disposableGeos.push(playFloorGeo);
  const playFloor = new THREE.Mesh(playFloorGeo, localMats.roadMat);
  playFloor.rotation.x = -Math.PI / 2;
  playFloor.position.y = 0;
  playFloor.receiveShadow = true;
  envGroup.add(playFloor);

  // ── OPEN-AIR URBAN ROADBLOCK PERIMETER (Concrete Jersey Barriers & Checkpoint Beacons) ──
  const halfW = PLAY_W_3D * 0.5 + 0.52;
  const halfD = PLAY_D_3D * 0.5 + 0.52;
  const barrierBaseGeo = new RoundedBoxGeometry(2.35, 0.62, 0.58, 2, 0.06);
  const barrierCapGeo = new RoundedBoxGeometry(2.3, 0.16, 0.36, 2, 0.03);
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.76, 10);
  disposableGeos.push(barrierBaseGeo, barrierCapGeo, bollardGeo);

  for (const sideZ of [-halfD, halfD]) {
    for (let x = -halfW + 1.4; x <= halfW - 1.4; x += 2.75) {
      const b = new THREE.Mesh(barrierBaseGeo, localMats.concrete);
      b.position.set(x, 0.31, sideZ);
      const cap = new THREE.Mesh(barrierCapGeo, assets.materials.hazardStrip);
      cap.position.set(x, 0.66, sideZ);
      envGroup.add(b, cap);
    }
  }

  const barrierEWBaseGeo = new RoundedBoxGeometry(0.58, 0.62, 2.25, 2, 0.06);
  const barrierEWCapGeo = new RoundedBoxGeometry(0.36, 0.16, 2.2, 2, 0.03);
  disposableGeos.push(barrierEWBaseGeo, barrierEWCapGeo);
  for (const sideX of [-halfW, halfW]) {
    for (let z = -halfD + 1.4; z <= halfD - 1.4; z += 2.65) {
      const b = new THREE.Mesh(barrierEWBaseGeo, localMats.concrete);
      b.position.set(sideX, 0.31, z);
      const cap = new THREE.Mesh(barrierEWCapGeo, assets.materials.hazardStrip);
      cap.position.set(sideX, 0.66, z);
      envGroup.add(b, cap);
    }
  }

  const postCorners = [
    [-halfW - 0.35, -halfD - 0.35],
    [halfW + 0.35, -halfD - 0.35],
    [-halfW - 0.35, halfD + 0.35],
    [halfW + 0.35, halfD + 0.35],
  ];
  for (const [cx, cz] of postCorners) {
    const bol = new THREE.Mesh(bollardGeo, localMats.darkSteel);
    bol.position.set(cx, 0.38, cz);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), localMats.warmBeacon);
    tip.position.set(cx, 0.82, cz);
    envGroup.add(bol, tip);
  }

  // ── NAIROBI EXPRESSWAY ELEVATED VIADUCT (Midground North Archway) ──
  const viaductGroup = new THREE.Group();
  const viaductZ = -halfD - 6.0;
  const deckGeo = new THREE.BoxGeometry(82, 0.82, 3.7);
  const parapetGeo = new THREE.BoxGeometry(82, 0.48, 0.28);
  const soundPanelGeo = new THREE.BoxGeometry(82, 0.68, 0.08);
  const pierColGeo = new THREE.CylinderGeometry(0.62, 0.78, 3.25, 12);
  const pierCapGeo = new RoundedBoxGeometry(1.5, 0.68, 4.0, 2, 0.1);
  disposableGeos.push(deckGeo, parapetGeo, soundPanelGeo, pierColGeo, pierCapGeo);

  const deck = new THREE.Mesh(deckGeo, localMats.concreteDark);
  deck.position.set(0, 3.55, viaductZ);
  const parapetFront = new THREE.Mesh(parapetGeo, localMats.concrete);
  parapetFront.position.set(0, 4.2, viaductZ + 1.72);
  const parapetBack = new THREE.Mesh(parapetGeo, localMats.concrete);
  parapetBack.position.set(0, 4.2, viaductZ - 1.72);
  // Signature Nairobi Expressway translucent acoustic glass panels
  const glassFront = new THREE.Mesh(soundPanelGeo, localMats.acousticGlass);
  glassFront.position.set(0, 4.78, viaductZ + 1.74);
  const glassBack = new THREE.Mesh(soundPanelGeo, localMats.acousticGlass);
  glassBack.position.set(0, 4.78, viaductZ - 1.74);
  // Subtle illuminated warm architectural strip under deck edge
  const deckRimGlow = new THREE.Mesh(new THREE.BoxGeometry(82, 0.08, 0.08), localMats.warmBeacon);
  deckRimGlow.position.set(0, 3.2, viaductZ + 1.86);
  viaductGroup.add(deck, parapetFront, parapetBack, glassFront, glassBack, deckRimGlow);

  for (let px = -30; px <= 30; px += 10) {
    const col = new THREE.Mesh(pierColGeo, localMats.concrete);
    col.position.set(px, 1.62, viaductZ);
    const cap = new THREE.Mesh(pierCapGeo, localMats.concrete);
    cap.position.set(px, 3.12, viaductZ);
    viaductGroup.add(col, cap);
  }

  // Iconic green-and-white Nairobi Expressway Dual-Truss Gantry Signboard (positioned cleanly visible under HUD)
  const gantryPostGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.55, 8);
  const gantryBeamGeo = new THREE.BoxGeometry(10.6, 0.16, 0.24);
  const signBoardGeo = new THREE.BoxGeometry(9.4, 2.1, 0.26);
  disposableGeos.push(gantryPostGeo, gantryBeamGeo, signBoardGeo);
  for (const gx of [-5.1, 5.1]) {
    const gp = new THREE.Mesh(gantryPostGeo, localMats.darkSteel);
    gp.position.set(gx, 5.05, viaductZ + 1.52);
    viaductGroup.add(gp);
  }
  const topBeam = new THREE.Mesh(gantryBeamGeo, localMats.darkSteel);
  topBeam.position.set(0, 6.38, viaductZ + 1.52);
  const signFrame = new THREE.Mesh(signBoardGeo, localMats.darkSteel);
  signFrame.position.set(0, 5.42, viaductZ + 1.52);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(9.1, 1.92), localMats.expressSign);
  signFace.position.set(0, 5.42, viaductZ + 1.67);
  viaductGroup.add(topBeam, signFrame, signFace);

  // Expressway warm cobra-head streetlamps along the elevated deck
  for (let lx = -24; lx <= 24; lx += 8) {
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), localMats.darkSteel);
    lampPole.position.set(lx, 5.3, viaductZ - 0.1);
    const lampGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.26), localMats.warmBeacon);
    lampGlow.position.set(lx, 6.42, viaductZ + 0.18);
    viaductGroup.add(lampPole, lampGlow);
  }
  envGroup.add(viaductGroup);

  // ── HERO NAIROBI CBD SKYLINE (KICC, Britam Tower, Times Tower, GTC & Upper Hill Towers) ──
  const kicc = createKiccLandmark(localMats, animatedFlags, pulsingBeacons);
  kicc.position.set(2.8, 0, -halfD - 12.6);
  envGroup.add(kicc);

  // Iconic tapering Britam Tower (Northwest skyline anchor)
  const britamTower = createBritamTower(localMats, pulsingBeacons);
  britamTower.position.set(-12.2, 0, -halfD - 14.2);
  envGroup.add(britamTower);

  // Times Tower (Stepped bronze-glass landmark to the northeast)
  const timesTower = createSkyscraper(
    { w: 4.8, h: 17.6, d: 4.8, mat: localMats.glassBronze, trimMat: localMats.concrete, style: 'stepped', accentMat: localMats.warmBeacon, spire: true },
    localMats,
    pulsingBeacons
  );
  timesTower.position.set(14.4, 0, -halfD - 13.0);
  envGroup.add(timesTower);

  // Flanking varied Nairobi CBD & GTC high-rises creating a layered metropolitan horizon
  const skylineSpecs = [
    { x: -21.8, z: -halfD - 10.6, w: 5.2, h: 13.6, d: 5.0, mat: localMats.glassWarm, trimMat: localMats.concreteDark, style: 'octagonal', accentMat: localMats.emeraldBeacon, spire: true },
    { x: -22.8, z: -2.0, w: 4.6, h: 9.8, d: 5.6, mat: localMats.glassBronze, trimMat: localMats.concreteDark, style: 'stepped', accentMat: localMats.warmBeacon, spire: false },
    { x: 22.4, z: -halfD - 10.8, w: 5.4, h: 15.2, d: 5.0, mat: localMats.glassSapphire, trimMat: localMats.concreteDark, style: 'octagonal', accentMat: localMats.cyanBeacon, spire: true },
    { x: 24.4, z: -3.2, w: 4.8, h: 10.2, d: 5.8, mat: localMats.glassWarm, trimMat: localMats.concreteDark, style: 'stepped', accentMat: localMats.warmBeacon, spire: false },
    { x: 8.6, z: -halfD - 18.8, w: 4.6, h: 14.4, d: 4.6, mat: localMats.glassWarm, trimMat: localMats.concreteDark, style: 'stepped', accentMat: localMats.warmBeacon, spire: false },
    { x: -5.8, z: -halfD - 19.2, w: 4.8, h: 13.2, d: 4.6, mat: localMats.glassBronze, trimMat: localMats.concreteDark, style: 'octagonal', accentMat: localMats.emeraldBeacon, spire: false },
    { x: -29.5, z: -halfD - 16.5, w: 5.0, h: 11.6, d: 5.0, mat: localMats.glassSapphire, trimMat: localMats.concreteDark, style: 'stepped', accentMat: localMats.cyanBeacon, spire: false },
    { x: 30.2, z: -halfD - 16.2, w: 5.0, h: 12.0, d: 5.0, mat: localMats.glassBronze, trimMat: localMats.concreteDark, style: 'stepped', accentMat: localMats.warmBeacon, spire: false },
  ];
  for (const spec of skylineSpecs) {
    const tower = createSkyscraper(spec, localMats, pulsingBeacons);
    tower.position.set(spec.x, 0, spec.z);
    envGroup.add(tower);
  }

  // ── UHURU PARK ACACIA & PURPLE JACARANDA TREES + BOULEVARD STREETLAMPS ──
  const treeCoords = [
    [-halfW - 3.0, -halfD - 1.5, 'jacaranda', 1.2],
    [-halfW - 5.4, -halfD + 3.2, 'acacia', 1.1],
    [-halfW - 3.4, halfD - 2.6, 'jacaranda', 1.06],
    [-halfW - 6.0, halfD + 1.8, 'acacia', 1.18],
    [halfW + 3.0, -halfD - 1.4, 'acacia', 1.15],
    [halfW + 5.4, -halfD + 3.6, 'jacaranda', 1.14],
    [halfW + 3.4, halfD - 2.4, 'jacaranda', 1.08],
    [halfW + 6.0, halfD + 1.6, 'acacia', 1.18],
    [-9.6, -halfD - 2.7, 'jacaranda', 0.98],
    [9.6, -halfD - 2.7, 'acacia', 1.02],
    [-16.2, -halfD - 2.5, 'acacia', 1.05],
    [16.2, -halfD - 2.5, 'jacaranda', 1.04],
  ];
  for (const [tx, tz, variant, sc] of treeCoords) {
    const tree = createNairobiTree(variant, localMats, sc);
    tree.position.set(tx, 0, tz);
    tree.rotation.y = tx * 0.7 + tz * 0.5;
    envGroup.add(tree);
  }

  // Warm Nairobi boulevard streetlamps lining the intersection flanks
  const lampSpecs = [
    [-halfW - 1.35, -halfD + 2.4, 0],
    [-halfW - 1.35, halfD - 2.4, 0],
    [halfW + 1.35, -halfD + 2.4, Math.PI],
    [halfW + 1.35, halfD - 2.4, Math.PI],
  ];
  for (const [lx, lz, rotY] of lampSpecs) {
    const lamp = createStreetLamp(localMats, assets, rotY);
    lamp.position.set(lx, 0, lz);
    envGroup.add(lamp);
  }

  // Authentic vibrant parked Nairobi Matatu ("nganya") vans outside west & east roadblocks
  const matatuWest = createNairobiMatatu(localMats.matatuWest, 0x204d6b, localMats);
  matatuWest.group.position.set(-halfW - 3.35, 0, 0.45);
  matatuWest.group.rotation.y = 0.14;
  const matatuEast = createNairobiMatatu(localMats.matatuEast, 0x3b2242, localMats);
  matatuEast.group.position.set(halfW + 3.45, 0, -0.75);
  matatuEast.group.rotation.y = Math.PI - 0.16;
  disposableMats.push(...matatuWest.extraMats, ...matatuEast.extraMats);
  envGroup.add(matatuWest.group, matatuEast.group);

  // Subtle shadow receivers/casters
  envGroup.traverse((child) => {
    if (
      child.isMesh &&
      child !== playFloor &&
      child !== surroundGround &&
      child !== aveEW &&
      child !== aveNS &&
      child !== skyDome.mesh &&
      child.material !== localMats.acousticGlass &&
      child.material !== localMats.ngongHills
    ) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  // Composite animated Nairobi Expressway traffic (matatus & sedans with glowing headlights & taillights)
  const movingTraffic = [];
  const vehiclePalette = [0xf2b84b, 0x45c4a0, 0xd95648, 0xe8edf2, 0x4888c8, 0xe6823a, 0x8f5cc8, 0x2fa876];
  for (let i = 0; i < 8; i++) {
    const laneDir = i % 2 === 0 ? 1 : -1;
    const isBus = i % 3 === 0;
    const carMat = new THREE.MeshStandardMaterial({
      color: vehiclePalette[i % vehiclePalette.length],
      roughness: 0.3,
      metalness: 0.45,
    });
    disposableMats.push(carMat);
    const vehicle = createExpresswayVehicle(carMat, laneDir, isBus, localMats);
    vehicle.position.set(-34 + i * 9.6, 3.96, viaductZ + (laneDir > 0 ? 0.78 : -0.78));
    vehicle.userData = { dir: laneDir, speed: (isBus ? 4.8 : 6.4) + (i % 3) * 1.1 };
    envGroup.add(vehicle);
    movingTraffic.push(vehicle);
  }

  return {
    group: envGroup,
    movingTraffic,
    animatedFlags,
    pulsingBeacons,
    dispose() {
      disposableTex.forEach((t) => t.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableGeos.forEach((g) => g.dispose());
    },
  };
}

// ── 17. 3D WARRING TASK MODELS (CAPTURE BEACON, JAMMER, SIEGE TURRET, COMMAND CITADEL, WARHEAD) ──

export function createCaptureZoneModel(assets) {
  const group = new THREE.Group();

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xf5b842,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.05;
  outerRing.renderOrder = 3;

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x38c496,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fillDisc = new THREE.Mesh(new THREE.CircleGeometry(0.92, 48), fillMat);
  fillDisc.rotation.x = -Math.PI / 2;
  fillDisc.position.y = 0.04;
  fillDisc.scale.setScalar(0.05);
  fillDisc.renderOrder = 2;

  const zoneRings = new THREE.Group();
  zoneRings.add(outerRing, fillDisc);
  group.add(zoneRings);

  const beaconGroup = new THREE.Group();
  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.24, 8), assets.materials.darkAlloy);
  basePad.position.y = 0.12;
  const coreColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.35, 8), assets.materials.matteSteel);
  coreColumn.position.y = 0.85;
  const orbMat = assets.materials.glowAmber.clone();
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), orbMat);
  orb.position.y = 1.72;
  const rotor = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 20), assets.materials.polishedBrass);
  rotor.position.y = 1.72;
  const halo = new THREE.Sprite(assets.materials.haloAmber);
  halo.scale.set(1.6, 1.6, 1);
  halo.position.y = 1.72;

  beaconGroup.add(basePad, coreColumn, orb, rotor, halo);
  group.add(beaconGroup);

  group.userData = {
    zoneRings,
    outerMat,
    fillDisc,
    fillMat,
    orb,
    orbMat,
    rotor,
    halo,
  };
  return group;
}

export function createDestructibleTargetModel(kind, assets) {
  const { materials, addContactShadow, createEnemyHealthBar } = assets;
  const root = new THREE.Group();
  addContactShadow(root, kind === 'command' ? 2.8 : 2.3);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(kind === 'command' ? 0.96 : 0.78, kind === 'command' ? 1.14 : 0.92, 0.3, 8),
    materials.darkAlloy
  );
  plinth.position.y = 0.15;
  root.add(plinth);

  const hazardCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(kind === 'command' ? 0.88 : 0.72, kind === 'command' ? 0.94 : 0.76, 0.14, 8),
    materials.hazardStrip
  );
  hazardCollar.position.y = 0.36;
  root.add(hazardCollar);

  let spinner = null;
  let turretHead = null;
  let laserSight = null;
  let laserMat = null;

  if (kind === 'turret') {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.6, 0.56, 8), materials.matteSteel);
    pedestal.position.y = 0.7;
    root.add(pedestal);

    turretHead = new THREE.Group();
    turretHead.position.y = 1.05;
    const housing = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.44, 0.82, 2, 0.06), materials.chargerHull);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), materials.glowCrimson);
    dome.position.y = 0.22;
    const barrelGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.05, 10);
    barrelGeo.rotateZ(Math.PI / 2);
    for (const bz of [-0.18, 0.18]) {
      const bar = new THREE.Mesh(barrelGeo, materials.brushedSteel);
      bar.position.set(0.68, 0, bz);
      turretHead.add(bar);
    }
    const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), materials.glowAmber);
    muzzleGlow.position.set(1.18, 0, 0);

    const laserGeo = new THREE.CylinderGeometry(0.032, 0.032, 20, 6);
    laserGeo.rotateZ(Math.PI / 2);
    laserGeo.translate(10, 0, 0);
    laserMat = new THREE.MeshBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    laserSight = new THREE.Mesh(laserGeo, laserMat);
    laserSight.position.set(1.18, 0, 0);
    laserSight.visible = false;

    turretHead.add(housing, dome, muzzleGlow, laserSight);
    root.add(turretHead);
  } else if (kind === 'command') {
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 1.85, 6), materials.wardenHull);
    obelisk.position.y = 1.32;
    root.add(obelisk);

    const finGeo = new RoundedBoxGeometry(0.24, 1.3, 0.42, 2, 0.04);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, materials.anodizedCopper);
      fin.position.set(Math.cos(a) * 0.65, 1.0, Math.sin(a) * 0.65);
      fin.rotation.y = -a;
      root.add(fin);
    }

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), materials.glowCrimson);
    core.position.y = 2.48;
    const coreHalo = new THREE.Sprite(materials.haloCrimson);
    coreHalo.scale.set(1.75, 1.75, 1);
    coreHalo.position.y = 2.48;
    root.add(core, coreHalo);

    spinner = new THREE.Group();
    spinner.position.y = 2.48;
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 24), materials.polishedBrass);
    ringA.rotation.x = Math.PI / 3;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.045, 8, 22), materials.glowCrimson);
    ringB.rotation.y = Math.PI / 3;
    spinner.add(ringA, ringB);
    root.add(spinner);

    turretHead = new THREE.Group();
    turretHead.position.y = 1.65;
    const laserGeo = new THREE.CylinderGeometry(0.036, 0.036, 22, 6);
    laserGeo.rotateZ(Math.PI / 2);
    laserGeo.translate(11, 0, 0);
    laserMat = new THREE.MeshBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    laserSight = new THREE.Mesh(laserGeo, laserMat);
    laserSight.visible = false;
    turretHead.add(laserSight);
    root.add(turretHead);
  } else {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.5, 6), materials.matteSteel);
    mast.position.y = 1.15;
    root.add(mast);

    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 8), materials.glowCrimson);
    coil.position.y = 1.55;
    root.add(coil);

    spinner = new THREE.Group();
    spinner.position.y = 2.1;
    const dishA = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.14, 0.24, 2, 0.03), materials.anodizedCopper);
    const dishB = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.14, 1.15, 2, 0.03), materials.anodizedCopper);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), materials.glowCrimson);
    const halo = new THREE.Sprite(materials.haloCrimson);
    halo.scale.set(1.5, 1.5, 1);
    spinner.add(dishA, dishB, orb, halo);
    root.add(spinner);
  }

  const healthBar = createEnemyHealthBar(kind === 'command' ? 3.25 : kind === 'turret' ? 2.15 : 2.85);
  healthBar.visible = true;
  root.add(healthBar);

  const flashTargets = [];
  root.traverse((child) => {
    if (child.isMesh && !child.material?.transparent && child !== laserSight) {
      flashTargets.push({ mesh: child, originalMaterial: child.material });
    }
  });

  root.userData = {
    spinner,
    turretHead,
    laserSight,
    laserMat,
    healthBar,
    flashTargets,
  };
  return root;
}

export function createWarheadPickupModel(assets) {
  const { materials, addContactShadow } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 1.5);

  const spinGroup = new THREE.Group();
  spinGroup.position.y = 0.8;
  root.add(spinGroup);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 6), materials.darkAlloy);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 6), materials.glowEmerald);
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.28, 6), materials.polishedBrass);
  capTop.position.y = 0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 22), materials.glowEmerald);
  ring.rotation.x = Math.PI / 2.6;
  const halo = new THREE.Sprite(materials.haloEmerald);
  halo.scale.set(1.65, 1.65, 1);

  spinGroup.add(body, band, capTop, ring, halo);

  const spireMat = new THREE.MeshBasicMaterial({
    color: 0x52e0b0,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 3.6, 10, 1, true), spireMat);
  spire.position.y = 1.8;
  spire.renderOrder = 3;
  root.add(spire);

  root.userData = { spinGroup };
  return root;
}
