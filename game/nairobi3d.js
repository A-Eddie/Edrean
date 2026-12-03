// Circuit Breaker — AAA 3D Nairobi City Expansion Environment & Warring Task Models
// Procedurally constructs Nairobi CBD at equatorial golden-hour dusk:
// KICC fluted cylindrical tower & conical amphitheater, Times Tower, Nairobi Expressway viaduct
// with Kenyan highway gantry signage, illuminated CBD glass towers, Uhuru Park acacia & jacaranda trees,
// tarmac avenues with crosswalks & concrete Jersey roadblocks, and composite 3D warring task structures.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PLAY_W_3D, PLAY_D_3D } from './coords3d.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

// ── 1. PROCEDURAL NAIROBI CBD ASPHALT INTERSECTION & PLAZA TEXTURE ──
function createNairobiRoadTexture(maxAnisotropy = 4) {
  const w = 1024;
  const h = 640;
  const { canvas, ctx } = makeCanvas(w, h);

  // Rich weathered Nairobi dark tarmac base
  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt aggregate noise
  for (let i = 0; i < 9000; i++) {
    const x = (i * 97 + (i % 13) * 17) % w;
    const y = (i * 193 + Math.floor(i / 64) * 23) % h;
    const v = 30 + ((i * 31) % 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer paved pedestrian plaza sidewalks framing the 4 corners of the intersection
  const roadHalfW = 158;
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
    ctx.fillStyle = '#393e46';
    ctx.fillRect(sx, sy, sw, sh);
    // Paving stone grid
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.45)';
    ctx.lineWidth = 2;
    for (let px = sx; px <= sx + sw; px += 32) {
      ctx.beginPath();
      ctx.moveTo(px, sy);
      ctx.lineTo(px, sy + sh);
      ctx.stroke();
    }
    for (let py = sy; py <= sy + sh; py += 32) {
      ctx.beginPath();
      ctx.moveTo(sx, py);
      ctx.lineTo(sx + sw, py);
      ctx.stroke();
    }
    // Red-and-white painted Kenyan concrete sidewalk curb border
    ctx.strokeStyle = '#c8c4bc';
    ctx.lineWidth = 8;
    ctx.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8);
  }

  // Double amber-yellow Kenyan highway center divider lines (N/S and E/W)
  ctx.strokeStyle = 'rgba(236, 179, 58, 0.85)';
  ctx.lineWidth = 4;
  // North & South approaches
  for (const offset of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(cx + offset, 0);
    ctx.lineTo(cx + offset, cy - roadHalfH - 22);
    ctx.moveTo(cx + offset, cy + roadHalfH + 22);
    ctx.lineTo(cx + offset, h);
    ctx.stroke();
  }
  // East & West approaches
  for (const offset of [-5, 5]) {
    ctx.beginPath();
    ctx.moveTo(0, cy + offset);
    ctx.lineTo(cx - roadHalfW - 22, cy + offset);
    ctx.moveTo(cx + roadHalfW + 22, cy + offset);
    ctx.lineTo(w, cy + offset);
    ctx.stroke();
  }

  // Dashed white lane dividers
  ctx.strokeStyle = 'rgba(240, 238, 232, 0.56)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 16]);
  for (const laneOff of [-78, 78]) {
    ctx.beginPath();
    ctx.moveTo(cx + laneOff, 0);
    ctx.lineTo(cx + laneOff, cy - roadHalfH - 20);
    ctx.moveTo(cx + laneOff, cy + roadHalfH + 20);
    ctx.lineTo(cx + laneOff, h);
    ctx.stroke();
  }
  for (const laneOff of [-64, 64]) {
    ctx.beginPath();
    ctx.moveTo(0, cy + laneOff);
    ctx.lineTo(cx - roadHalfW - 20, cy + laneOff);
    ctx.moveTo(cx + roadHalfW + 20, cy + laneOff);
    ctx.lineTo(w, cy + laneOff);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crisp zebra pedestrian crosswalks on all 4 approaches
  ctx.fillStyle = 'rgba(242, 239, 232, 0.78)';
  for (let x = cx - roadHalfW + 18; x < cx + roadHalfW - 14; x += 26) {
    ctx.fillRect(x, cy - roadHalfH - 24, 14, 24);
    ctx.fillRect(x, cy + roadHalfH, 14, 24);
  }
  for (let y = cy - roadHalfH + 16; y < cy + roadHalfH - 12; y += 24) {
    ctx.fillRect(cx - roadHalfW - 24, y, 24, 13);
    ctx.fillRect(cx + roadHalfW, y, 24, 13);
  }

  // Central Nairobi CBD roundabout tactical ring
  ctx.strokeStyle = 'rgba(236, 179, 58, 0.58)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(82, 196, 160, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp painted road lettering
  ctx.fillStyle = 'rgba(244, 239, 233, 0.52)';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('UHURU HWY', cx - 255, cy - 22);
  ctx.fillText('KICC PLAZA', cx + 255, cy - 22);

  ctx.fillStyle = 'rgba(233, 180, 76, 0.62)';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('NAIROBI CBD // SECTOR 01', cx, cy + 112);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 2. ILLUMINATED NAIROBI SKYSCRAPER GLASS FACADE TEXTURE ──
function createSkyscraperFacadeTexture(baseHex, litHex, accentHex, maxAnisotropy = 4) {
  const w = 256;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 20;
  const padX = 5;
  const padY = 6;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    // Structural spandrel floor band
    ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
    ctx.fillRect(0, r * cellH, w, 4);
    for (let c = 0; c < cols; c++) {
      const hash = ((r * 37 + c * 73 + 19) * 13) % 100;
      const x = c * cellW + padX;
      const y = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 1.4;
      if (hash < 46) {
        ctx.fillStyle = litHex;
      } else if (hash < 62) {
        ctx.fillStyle = accentHex;
      } else {
        ctx.fillStyle = 'rgba(18, 28, 44, 0.82)';
      }
      ctx.fillRect(x, y, ww, wh);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 3. KENYAN HIGHWAY GANTRY SIGNBOARD TEXTURE (NAIROBI EXPRESSWAY · KICC) ──
function createExpresswaySignTexture(maxAnisotropy = 4) {
  const w = 512;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  // Authentic deep emerald-green Kenyan highway signboard
  ctx.fillStyle = '#0f5c3a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f4efe9';
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  // Kenyan flag color micro-stripe along bottom edge of gantry sign
  ctx.fillStyle = '#111111';
  ctx.fillRect(14, h - 22, (w - 28) / 3, 7);
  ctx.fillStyle = '#c42b2b';
  ctx.fillRect(14 + (w - 28) / 3, h - 22, (w - 28) / 3, 7);
  ctx.fillStyle = '#1b8a4e';
  ctx.fillRect(14 + ((w - 28) * 2) / 3, h - 22, (w - 28) / 3, 7);

  ctx.fillStyle = '#f8f5ef';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NAIROBI EXPRESSWAY', w * 0.5, 50);

  ctx.fillStyle = '#ffd670';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('◀ UHURU HWY  ·  KICC CBD  ·  WESTLANDS ▶', w * 0.5, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ── 4. COMPOSITE KICC (KENYATTA INTERNATIONAL CONVENTION CENTRE) HERO LANDMARK ──
function createKiccLandmark(localMats) {
  const group = new THREE.Group();

  // Wide terraced sandstone plaza podium
  const podium = new THREE.Mesh(new RoundedBoxGeometry(10.8, 1.5, 7.6, 2, 0.1), localMats.sandstone);
  podium.position.set(0, 0.75, 0);
  group.add(podium);

  // Colonnade facade ribs across podium front
  const pillarGeo = new THREE.BoxGeometry(0.32, 1.4, 0.32);
  for (let x = -4.6; x <= 4.6; x += 1.15) {
    const pil = new THREE.Mesh(pillarGeo, localMats.terracotta);
    pil.position.set(x, 0.8, 3.85);
    group.add(pil);
  }

  // Iconic 28-story cylindrical KICC Tower core
  const towerH = 17.5;
  const towerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.32, towerH, 24),
    localMats.kiccTowerFacade
  );
  towerCore.position.set(0, 1.5 + towerH * 0.5, -0.4);
  group.add(towerCore);

  // 16 Signature vertical fluted terracotta-concrete architectural fins encircling KICC!
  const finGeo = new THREE.BoxGeometry(0.24, towerH + 0.2, 0.44);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, localMats.terracotta);
    fin.position.set(Math.cos(a) * 2.25, 1.5 + towerH * 0.5, -0.4 + Math.sin(a) * 2.25);
    fin.rotation.y = -a + Math.PI * 0.5;
    group.add(fin);
  }

  // Iconic flared circular revolving rooftop restaurant & helipad crown saucer
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.1, 0.95, 24), localMats.sandstone);
  neck.position.set(0, 1.5 + towerH + 0.45, -0.4);
  group.add(neck);

  const crownDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 2.85, 0.85, 24), localMats.kiccCrownGlass);
  crownDeck.position.set(0, 1.5 + towerH + 1.35, -0.4);
  group.add(crownDeck);

  const helipadCap = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.35, 0.28, 24), localMats.terracotta);
  helipadCap.position.set(0, 1.5 + towerH + 1.9, -0.4);
  group.add(helipadCap);

  // Warm illuminated halo ring around KICC rooftop crown
  const crownGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.32, 0.08, 8, 28),
    localMats.warmBeacon
  );
  crownGlowRing.rotation.x = Math.PI / 2;
  crownGlowRing.position.set(0, 1.5 + towerH + 1.72, -0.4);
  group.add(crownGlowRing);

  // Central communications spire & red aviation warning strobe
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 3.2, 8), localMats.darkSteel);
  spire.position.set(0, 1.5 + towerH + 3.6, -0.4);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), localMats.redBeacon);
  strobe.position.set(0, 1.5 + towerH + 5.2, -0.4);
  group.add(spire, strobe);

  // Adjacent iconic KICC Conical Amphitheater Pavilion (classic traditional hut-inspired roof!)
  const amphiBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 1.6, 12), localMats.sandstone);
  amphiBase.position.set(-6.8, 0.8, 0.5);
  const amphiRoof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.2, 12), localMats.terracotta);
  amphiRoof.position.set(-6.8, 3.2, 0.5);
  const amphiCap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 0.5, 12), localMats.warmBeacon);
  amphiCap.position.set(-6.8, 4.9, 0.5);
  group.add(amphiBase, amphiRoof, amphiCap);

  return group;
}

// ── 5. COMPOSITE TIMES TOWER & CBD MODERN GLASS HIGH-RISES ──
function createSkyscraper(width, height, depth, facadeMat, trimMat, localMats, hasSpire = false) {
  const group = new THREE.Group();

  // Ground lobby podium
  const podium = new THREE.Mesh(
    new RoundedBoxGeometry(width + 0.55, 1.6, depth + 0.55, 2, 0.08),
    trimMat
  );
  podium.position.y = 0.8;
  group.add(podium);

  // Primary glazed tower shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), facadeMat);
  shaft.position.y = 1.6 + height * 0.5;
  group.add(shaft);

  // Stepped setback crown tier
  const crownH = Math.max(1.5, height * 0.18);
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, crownH, depth * 0.72),
    facadeMat
  );
  crown.position.y = 1.6 + height + crownH * 0.5;
  group.add(crown);

  // Architectural roof parapet trim
  const roofRim = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.76, 0.24, depth * 0.76),
    trimMat
  );
  roofRim.position.y = 1.6 + height + crownH + 0.12;
  group.add(roofRim);

  if (hasSpire) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 2.8, 6), localMats.darkSteel);
    mast.position.y = 1.6 + height + crownH + 1.5;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), localMats.redBeacon);
    beacon.position.y = 1.6 + height + crownH + 2.95;
    group.add(mast, beacon);
  }

  return group;
}

// ── 6. COMPOSITE UHURU PARK ACACIA & JACARANDA TREE ──
function createNairobiTree(variant, localMats, scale = 1) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.24, 1.75, 7),
    localMats.treeBark
  );
  trunk.position.y = 0.88;
  group.add(trunk);

  const canopyMat = variant === 'jacaranda' ? localMats.jacarandaLeaf : localMats.acaciaLeaf;
  // Layered flat-topped African acacia / lush jacaranda crowns (3 distinct canopy puffs)
  const mainCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), canopyMat);
  mainCrown.scale.set(1.35, 0.56, 1.25);
  mainCrown.position.set(0, 2.05, 0);

  const sideA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 1), canopyMat);
  sideA.scale.set(1.25, 0.52, 1.15);
  sideA.position.set(0.75, 1.85, 0.35);

  const sideB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), canopyMat);
  sideB.scale.set(1.2, 0.52, 1.1);
  sideB.position.set(-0.68, 1.88, -0.3);

  group.add(mainCrown, sideA, sideB);
  group.scale.setScalar(scale);
  return group;
}

// ── 7. COMPOSITE URBAN STREETLAMP ──
function createStreetLamp(localMats, assets, rotY = 0) {
  const group = new THREE.Group();
  group.rotation.y = rotY;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.8, 8), localMats.darkSteel);
  pole.position.y = 1.9;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.1), localMats.darkSteel);
  arm.position.set(0.42, 3.74, 0);
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.14, 0.24, 2, 0.03), localMats.warmBeacon);
  head.position.set(0.82, 3.66, 0);

  const halo = new THREE.Sprite(assets.materials.haloWarm);
  halo.scale.set(2.1, 2.1, 1);
  halo.position.set(0.82, 3.55, 0);

  group.add(pole, arm, head, halo);
  return group;
}

// ── 8. COMPOSITE KENYAN URBAN TACTICAL TRANSPORT VAN (PERIMETER AMBIENT PROP) ──
function createNairobiVan(bodyHex, accentHex, localMats) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.35, roughness: 0.42 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.2, roughness: 0.5 });

  const hull = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.92, 1.24, 2, 0.12), bodyMat);
  hull.position.y = 0.72;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.18, 1.26), stripeMat);
  stripe.position.y = 0.68;
  const windshield = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.42, 1.08, 2, 0.04), localMats.darkGlass);
  windshield.position.set(1.22, 0.9, 0);

  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [[0.82, 0.62], [0.82, -0.62], [-0.82, 0.62], [-0.82, -0.62]]) {
    const w = new THREE.Mesh(wheelGeo, localMats.darkRubber);
    w.position.set(wx, 0.26, wz);
    group.add(w);
  }
  for (const hz of [-0.36, 0.36]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.18), localMats.warmBeacon);
    hl.position.set(1.31, 0.54, hz);
    group.add(hl);
  }

  group.add(hull, stripe, windshield);
  return group;
}

// ── 9. COMPLETE 3D NAIROBI CITY ENVIRONMENT BUILDER ──
export function createNairobiEnvironment(assets, maxAnisotropy = 4) {
  const envGroup = new THREE.Group();
  const disposableTex = [];
  const disposableMats = [];
  const disposableGeos = [];

  const roadTex = createNairobiRoadTexture(maxAnisotropy);
  const kiccFacadeTex = createSkyscraperFacadeTexture('#9b7355', '#ffd899', '#e2b578', maxAnisotropy);
  const glassWarmTex = createSkyscraperFacadeTexture('#1f2f44', '#ffcf80', '#63c5da', maxAnisotropy);
  const glassBronzeTex = createSkyscraperFacadeTexture('#2b2625', '#f7b963', '#52c4a0', maxAnisotropy);
  const expressSignTex = createExpresswaySignTexture(maxAnisotropy);
  disposableTex.push(roadTex, kiccFacadeTex, glassWarmTex, glassBronzeTex, expressSignTex);

  const localMats = {
    earthPark: new THREE.MeshStandardMaterial({ color: 0x263529, roughness: 0.92, metalness: 0.04 }),
    redSoil: new THREE.MeshStandardMaterial({ color: 0x5c3728, roughness: 0.94, metalness: 0.04 }),
    outerTarmac: new THREE.MeshStandardMaterial({ color: 0x1e232b, roughness: 0.86, metalness: 0.1 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x6c727a, roughness: 0.84, metalness: 0.08 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.82, metalness: 0.12 }),
    sandstone: new THREE.MeshStandardMaterial({ color: 0xb99474, roughness: 0.78, metalness: 0.08 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xa46244, roughness: 0.74, metalness: 0.12 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.45, metalness: 0.72 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x121d2b, roughness: 0.14, metalness: 0.4 }),
    darkRubber: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.92, metalness: 0.05 }),
    kiccTowerFacade: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: kiccFacadeTex,
      emissive: 0xffc677,
      emissiveMap: kiccFacadeTex,
      emissiveIntensity: 0.35,
      roughness: 0.62,
      metalness: 0.18,
    }),
    kiccCrownGlass: new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: 0xffb357,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.35,
    }),
    glassWarm: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassWarmTex,
      emissive: 0xffd185,
      emissiveMap: glassWarmTex,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.55,
    }),
    glassBronze: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassBronzeTex,
      emissive: 0xffbc69,
      emissiveMap: glassBronzeTex,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.52,
    }),
    warmBeacon: new THREE.MeshStandardMaterial({
      color: 0xffe6b3,
      emissive: 0xffb84d,
      emissiveIntensity: 2.6,
      roughness: 0.18,
      metalness: 0.1,
    }),
    redBeacon: new THREE.MeshStandardMaterial({
      color: 0xff6b6b,
      emissive: 0xff3b3b,
      emissiveIntensity: 3.0,
      roughness: 0.15,
      metalness: 0.1,
    }),
    expressSign: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: expressSignTex,
      emissive: 0xffffff,
      emissiveMap: expressSignTex,
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.12,
    }),
    treeBark: new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.92, metalness: 0.04 }),
    acaciaLeaf: new THREE.MeshStandardMaterial({ color: 0x2f6841, roughness: 0.84, metalness: 0.05 }),
    jacarandaLeaf: new THREE.MeshStandardMaterial({ color: 0x7a52b3, roughness: 0.78, metalness: 0.05 }),
    roadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      bumpMap: assets.textures.concreteBumpTex,
      bumpScale: 0.045,
      roughnessMap: assets.textures.floorRoughnessTex,
      roughness: 0.82,
      metalness: 0.12,
    }),
  };
  disposableMats.push(...Object.values(localMats));

  // Extended outdoor Uhuru Park greenery & urban ground plane (blends cleanly into dusk fog)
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

  // Subtle Kenyan red-soil park planter strips along Uhuru Park flanks
  const parkStripGeo = new THREE.BoxGeometry(16, 0.14, 10);
  disposableGeos.push(parkStripGeo);
  for (const [px, pz] of [[-21, 14], [21, 14], [-22, -13], [22, -13]]) {
    const planter = new THREE.Mesh(parkStripGeo, localMats.redSoil);
    planter.position.set(px, -0.01, pz);
    envGroup.add(planter);
  }

  // Main playable Nairobi CBD intersection tarmac surface (PLAY_W_3D + 2.4 x PLAY_D_3D + 2.4)
  const playFloorGeo = new THREE.PlaneGeometry(PLAY_W_3D + 2.4, PLAY_D_3D + 2.4);
  disposableGeos.push(playFloorGeo);
  const playFloor = new THREE.Mesh(playFloorGeo, localMats.roadMat);
  playFloor.rotation.x = -Math.PI / 2;
  playFloor.position.y = 0;
  playFloor.receiveShadow = true;
  envGroup.add(playFloor);

  // ── OPEN-AIR URBAN ROADBLOCK PERIMETER (Concrete Jersey Barriers & Tactical Barricades) ──
  const halfW = PLAY_W_3D * 0.5 + 0.52;
  const halfD = PLAY_D_3D * 0.5 + 0.52;
  const barrierBaseGeo = new RoundedBoxGeometry(2.35, 0.62, 0.58, 2, 0.06);
  const barrierCapGeo = new RoundedBoxGeometry(2.3, 0.16, 0.36, 2, 0.03);
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.72, 10);
  disposableGeos.push(barrierBaseGeo, barrierCapGeo, bollardGeo);

  // North & South segmented Jersey roadblocks framing the urban plaza cleanly
  for (const sideZ of [-halfD, halfD]) {
    for (let x = -halfW + 1.4; x <= halfW - 1.4; x += 2.75) {
      const b = new THREE.Mesh(barrierBaseGeo, localMats.concrete);
      b.position.set(x, 0.31, sideZ);
      const cap = new THREE.Mesh(barrierCapGeo, assets.materials.hazardStrip);
      cap.position.set(x, 0.66, sideZ);
      envGroup.add(b, cap);
    }
  }

  // East & West segmented Jersey roadblocks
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

  // Corner fortified checkpoint posts with glowing amber beacons
  const postCorners = [
    [-halfW - 0.35, -halfD - 0.35],
    [halfW + 0.35, -halfD - 0.35],
    [-halfW - 0.35, halfD + 0.35],
    [halfW + 0.35, halfD + 0.35],
  ];
  for (const [cx, cz] of postCorners) {
    const bol = new THREE.Mesh(bollardGeo, localMats.darkSteel);
    bol.position.set(cx, 0.36, cz);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), localMats.warmBeacon);
    tip.position.set(cx, 0.78, cz);
    envGroup.add(bol, tip);
  }

  // ── NAIROBI EXPRESSWAY ELEVATED VIADUCT (Midground North Archway) ──
  const viaductGroup = new THREE.Group();
  const viaductZ = -halfD - 5.8;
  const deckGeo = new THREE.BoxGeometry(76, 0.78, 3.4);
  const parapetGeo = new THREE.BoxGeometry(76, 0.48, 0.26);
  const pierColGeo = new THREE.CylinderGeometry(0.58, 0.72, 3.2, 12);
  const pierCapGeo = new RoundedBoxGeometry(1.4, 0.62, 3.7, 2, 0.08);
  disposableGeos.push(deckGeo, parapetGeo, pierColGeo, pierCapGeo);

  const deck = new THREE.Mesh(deckGeo, localMats.concreteDark);
  deck.position.set(0, 3.55, viaductZ);
  const parapetFront = new THREE.Mesh(parapetGeo, localMats.concrete);
  parapetFront.position.set(0, 4.18, viaductZ + 1.56);
  const parapetBack = new THREE.Mesh(parapetGeo, localMats.concrete);
  parapetBack.position.set(0, 4.18, viaductZ - 1.56);
  viaductGroup.add(deck, parapetFront, parapetBack);

  for (let px = -30; px <= 30; px += 10) {
    const col = new THREE.Mesh(pierColGeo, localMats.concrete);
    col.position.set(px, 1.6, viaductZ);
    const cap = new THREE.Mesh(pierCapGeo, localMats.concrete);
    cap.position.set(px, 3.1, viaductZ);
    viaductGroup.add(col, cap);
  }

  // Iconic green-and-white Nairobi Expressway Gantry Signboard right above north avenue!
  const gantryPostGeo = new THREE.CylinderGeometry(0.13, 0.15, 2.5, 8);
  const signBoardGeo = new THREE.BoxGeometry(8.6, 2.05, 0.24);
  disposableGeos.push(gantryPostGeo, signBoardGeo);
  for (const gx of [-4.6, 4.6]) {
    const gp = new THREE.Mesh(gantryPostGeo, localMats.darkSteel);
    gp.position.set(gx, 5.25, viaductZ + 1.38);
    viaductGroup.add(gp);
  }
  const signFrame = new THREE.Mesh(signBoardGeo, localMats.darkSteel);
  signFrame.position.set(0, 5.95, viaductZ + 1.38);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 1.88), localMats.expressSign);
  signFace.position.set(0, 5.95, viaductZ + 1.52);
  viaductGroup.add(signFrame, signFace);

  // Expressway warm cobra-head streetlamps along the elevated deck
  for (let lx = -24; lx <= 24; lx += 8) {
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6), localMats.darkSteel);
    lampPole.position.set(lx, 5.15, viaductZ - 0.1);
    const lampGlow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), localMats.warmBeacon);
    lampGlow.position.set(lx, 6.18, viaductZ + 0.18);
    viaductGroup.add(lampPole, lampGlow);
  }
  envGroup.add(viaductGroup);

  // ── HERO NAIROBI CBD SKYLINE (KICC, Times Tower, Britam/GTC Towers) ──
  const kicc = createKiccLandmark(localMats);
  kicc.position.set(2.4, 0, -halfD - 12.0);
  envGroup.add(kicc);

  // Times Tower (iconic stepped bronze-glazed Nairobi skyscraper to the northeast)
  const timesTower = createSkyscraper(4.6, 15.6, 4.6, localMats.glassBronze, localMats.concrete, localMats, true);
  timesTower.position.set(13.8, 0, -halfD - 12.6);
  envGroup.add(timesTower);

  // Flanking Nairobi CBD towers framing the skyline silhouette naturally
  const skylineSpecs = [
    { x: -13.6, z: -halfD - 12.4, w: 5.2, h: 13.8, d: 4.8, mat: localMats.glassWarm, spire: true },
    { x: -22.5, z: -halfD - 9.4, w: 4.8, h: 10.8, d: 5.2, mat: localMats.glassBronze, spire: false },
    { x: -21.8, z: -2.0, w: 4.4, h: 8.8, d: 5.6, mat: localMats.glassWarm, spire: false },
    { x: 21.8, z: -halfD - 10.2, w: 5.4, h: 12.4, d: 4.8, mat: localMats.glassWarm, spire: true },
    { x: 24.0, z: -3.5, w: 4.8, h: 9.4, d: 5.8, mat: localMats.glassBronze, spire: false },
    { x: 8.2, z: -halfD - 16.5, w: 4.2, h: 11.4, d: 4.2, mat: localMats.glassWarm, spire: false },
    { x: -6.8, z: -halfD - 16.8, w: 4.4, h: 11.0, d: 4.2, mat: localMats.glassBronze, spire: false },
  ];
  for (const s of skylineSpecs) {
    const tower = createSkyscraper(s.w, s.h, s.d, s.mat, localMats.concreteDark, localMats, s.spire);
    tower.position.set(s.x, 0, s.z);
    envGroup.add(tower);
  }

  // ── UHURU PARK ACACIA & PURPLE JACARANDA TREES + URBAN STREETLAMPS ──
  const treeCoords = [
    [-halfW - 3.0, -halfD - 1.5, 'jacaranda', 1.15],
    [-halfW - 5.2, -halfD + 3.2, 'acacia', 1.05],
    [-halfW - 3.4, halfD - 2.6, 'jacaranda', 1.0],
    [-halfW - 5.8, halfD + 1.8, 'acacia', 1.12],
    [halfW + 3.0, -halfD - 1.4, 'acacia', 1.1],
    [halfW + 5.2, -halfD + 3.6, 'jacaranda', 1.08],
    [halfW + 3.4, halfD - 2.4, 'jacaranda', 1.04],
    [halfW + 5.8, halfD + 1.6, 'acacia', 1.14],
    [-9.5, -halfD - 2.6, 'jacaranda', 0.94],
    [9.5, -halfD - 2.6, 'acacia', 0.96],
  ];
  for (const [tx, tz, variant, sc] of treeCoords) {
    const tree = createNairobiTree(variant, localMats, sc);
    tree.position.set(tx, 0, tz);
    tree.rotation.y = (tx * 0.7 + tz * 0.5);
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

  // Parked Nairobi urban tactical transport vans outside west & east roadblocks
  const vanWest = createNairobiVan(0x28475c, 0xe89b3c, localMats);
  vanWest.position.set(-halfW - 3.2, 0, 0.4);
  vanWest.rotation.y = 0.14;
  const vanEast = createNairobiVan(0x3a2a38, 0x52c4a0, localMats);
  vanEast.position.set(halfW + 3.3, 0, -0.8);
  vanEast.rotation.y = Math.PI - 0.16;
  envGroup.add(vanWest, vanEast);

  // Subtle shadow receivers/casters (keep skyline clean & grounded)
  envGroup.traverse((child) => {
    if (child.isMesh && child !== playFloor && child !== surroundGround && child !== aveEW && child !== aveNS) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  // Animated beacon strobes returned so renderer3d can pulse aviation lights cleanly
  const movingTraffic = [];
  const carGeo = new RoundedBoxGeometry(1.15, 0.42, 0.56, 2, 0.08);
  disposableGeos.push(carGeo);
  for (let i = 0; i < 6; i++) {
    const laneDir = i % 2 === 0 ? 1 : -1;
    const carMat = new THREE.MeshStandardMaterial({
      color: i % 3 === 0 ? 0xf2b84b : i % 3 === 1 ? 0x56c7a3 : 0xd65b4b,
      emissive: laneDir > 0 ? 0xffcf70 : 0xff4b4b,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      metalness: 0.4,
    });
    disposableMats.push(carMat);
    const car = new THREE.Mesh(carGeo, carMat);
    car.position.set(-28 + i * 11, 4.18, viaductZ + (laneDir > 0 ? 0.68 : -0.68));
    car.userData = { dir: laneDir, speed: 5.5 + (i % 3) * 1.4 };
    envGroup.add(car);
    movingTraffic.push(car);
  }

  return {
    group: envGroup,
    movingTraffic,
    dispose() {
      disposableTex.forEach((t) => t.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableGeos.forEach((g) => g.dispose());
    },
  };
}

// ── 10. 3D WARRING TASK MODELS (CAPTURE BEACON, JAMMER, SIEGE TURRET, COMMAND CITADEL, WARHEAD) ──

export function createCaptureZoneModel(assets) {
  const group = new THREE.Group();

  // Outer perimeter ring (unit radius 1.0 scaled dynamically to zone radius in 3D)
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

  // Inner radial capture fill disc (scales smoothly 0.05 -> 0.92 with capture fraction!)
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

  // Central KICC Relay Beacon pylon (grounded multi-part tactical relay)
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

  // Heavy concrete & steel armored octagonal anchor pad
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
    // Fortified Siege Plasma Turret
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

    // Laser telegraph beam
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
    // Nairobi Command Citadel Uplink Tower
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 1.85, 6), materials.wardenHull);
    obelisk.position.y = 1.32;
    root.add(obelisk);

    // 3 heavy copper buttress fins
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

    // Rotating upper defense laser ring for telegraph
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
    // Signal Jammer Pylon ('jammer')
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

  // Always-visible 3D armor bar above destructible warring targets so players track damage cleanly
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

  // Armored hexagonal warhead core canister
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 6), materials.darkAlloy);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 6), materials.glowEmerald);
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.28, 6), materials.polishedBrass);
  capTop.position.y = 0.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 22), materials.glowEmerald);
  ring.rotation.x = Math.PI / 2.6;
  const halo = new THREE.Sprite(materials.haloEmerald);
  halo.scale.set(1.65, 1.65, 1);

  spinGroup.add(body, band, capTop, ring, halo);

  // Vertical translucent beacon spire so warhead cores stand out clearly across Nairobi CBD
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
