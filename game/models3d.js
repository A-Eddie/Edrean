// Circuit Breaker — AAA Procedural 3D Robotics Test Bay Models & PBR Material Suite
// Uses RoundedBoxGeometry for chamfered mechanical silhouettes, procedural PBR brushed-metal/
// carbon-weave/corrugated-wall/tire-tread/roughness maps, custom GLSL Fresnel hex shield &
// volumetric floodlight shafts, diegetic 3D enemy armor bars, and grounded contact shadows.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARENA_W_3D, ARENA_D_3D, PLAY_W_3D, PLAY_D_3D } from './coords3d.js';
import { ENEMY_SPECS } from './engine.js';
import {
  createBrushedMetalMaps,
  createCarbonWeaveBumpMap,
  createTireTreadBumpMap,
  createIndustrialWallMaps,
  createConsoleScreenTexture,
  createFloorRoughnessMap,
  createFloorBayDecalTexture,
  createRadialGlowTexture,
  createHexShieldMaterial,
  createVolumetricShaftMaterial,
  createChargeLaneMaterial,
  createObservationGlassTexture,
  createThrusterPlumeMaterial,
} from './shaders3d.js';

function createContactShadowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(4, 7, 12, 0.78)');
  g.addColorStop(0.55, 'rgba(4, 7, 12, 0.36)');
  g.addColorStop(1, 'rgba(4, 7, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181f28';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#e0a22b';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(8, 12, 18, 0.36)';
  ctx.fillRect(0, 0, 256, 7);
  ctx.fillRect(0, 57, 256, 7);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createConcreteBumpTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2600; i++) {
    const x = (i * 73) % size;
    const y = (i * 137 + Math.floor(i / 256) * 19) % size;
    const v = 104 + ((i * 29) % 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.strokeStyle = '#5a5a5a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 5);
  return tex;
}

function createHeadlightBeamTexture() {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h * 0.43);
  ctx.lineTo(w, h * 0.05);
  ctx.lineTo(w, h * 0.95);
  ctx.lineTo(0, h * 0.57);
  ctx.closePath();
  ctx.clip();

  const gradX = ctx.createLinearGradient(0, 0, w, 0);
  gradX.addColorStop(0, 'rgba(255, 236, 194, 0.48)');
  gradX.addColorStop(0.45, 'rgba(255, 224, 170, 0.2)');
  gradX.addColorStop(1, 'rgba(255, 220, 160, 0)');
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(0,0,0,1)');
  gradY.addColorStop(0.24, 'rgba(0,0,0,0)');
  gradY.addColorStop(0.76, 'rgba(0,0,0,0)');
  gradY.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSharedAssets(maxAnisotropy = 4) {
  const shadowTex = createContactShadowTexture();
  const hazardTex = createHazardChevronTexture();
  const hazardTexNS = createHazardChevronTexture();
  hazardTexNS.repeat.set(16, 1);
  const hazardTexEW = createHazardChevronTexture();
  hazardTexEW.repeat.set(10, 1);
  const concreteBumpTex = createConcreteBumpTexture();
  const floorRoughnessTex = createFloorRoughnessMap(maxAnisotropy);
  const floorOverlayTex = createFloorBayDecalTexture(maxAnisotropy);
  const headlightTex = createHeadlightBeamTexture();
  const radialGlowTex = createRadialGlowTexture();
  const { bumpMap: metalBump, roughnessMap: metalRoughness } = createBrushedMetalMaps(maxAnisotropy);
  const carbonBump = createCarbonWeaveBumpMap(maxAnisotropy);
  const tireTreadBump = createTireTreadBumpMap(maxAnisotropy);
  const { map: wallMap, bumpMap: wallBump } = createIndustrialWallMaps(maxAnisotropy);
  const wallMapWide = wallMap.clone();
  wallMapWide.repeat.set(8, 2);
  wallMapWide.needsUpdate = true;
  const wallBumpWide = wallBump.clone();
  wallBumpWide.repeat.set(8, 2);
  wallBumpWide.needsUpdate = true;
  const consoleScreenTex = createConsoleScreenTexture(maxAnisotropy);
  const observationGlassTex = createObservationGlassTexture();

  hazardTex.anisotropy = maxAnisotropy;
  hazardTexNS.anisotropy = maxAnisotropy;
  hazardTexEW.anisotropy = maxAnisotropy;
  concreteBumpTex.anisotropy = maxAnisotropy;

  // Custom GLSL ShaderMaterials
  const wardenShield = createHexShieldMaterial();
  const volumetricShaft = createVolumetricShaftMaterial();
  const chargeLane = createChargeLaneMaterial();
  const thrusterFlame = createThrusterPlumeMaterial(0xb4f7ff, 0x1ea4e6);
  const amberFlame = createThrusterPlumeMaterial(0xffe69c, 0xf27d24);

  const materials = {
    // High-craft PBR CNC metals with brushed grain + panel seam bump/roughness maps
    matteSteel: new THREE.MeshStandardMaterial({
      color: 0x3e4b5b,
      metalness: 0.68,
      roughness: 0.52,
      bumpMap: metalBump,
      bumpScale: 0.028,
      roughnessMap: metalRoughness,
    }),
    darkAlloy: new THREE.MeshStandardMaterial({
      color: 0x1c2430,
      metalness: 0.62,
      roughness: 0.6,
      bumpMap: metalBump,
      bumpScale: 0.022,
      roughnessMap: metalRoughness,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0x9ab0c7,
      metalness: 0.88,
      roughness: 0.24,
      bumpMap: metalBump,
      bumpScale: 0.018,
    }),
    anodizedCopper: new THREE.MeshStandardMaterial({
      color: 0xdc7e4c,
      metalness: 0.78,
      roughness: 0.28,
      bumpMap: metalBump,
      bumpScale: 0.026,
      roughnessMap: metalRoughness,
    }),
    polishedBrass: new THREE.MeshStandardMaterial({
      color: 0xf0bc52,
      metalness: 0.9,
      roughness: 0.2,
    }),
    craneYellow: new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.45,
      roughness: 0.42,
      bumpMap: metalBump,
      bumpScale: 0.02,
    }),
    rubberTire: new THREE.MeshStandardMaterial({
      color: 0x161a20,
      metalness: 0.05,
      roughness: 0.92,
      bumpMap: tireTreadBump,
      bumpScale: 0.06,
    }),
    glossyVisor: new THREE.MeshStandardMaterial({
      color: 0x09131e,
      metalness: 0.32,
      roughness: 0.08,
    }),
    industrialWall: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallMapWide,
      bumpMap: wallBumpWide,
      bumpScale: 0.085,
      metalness: 0.56,
      roughness: 0.52,
    }),
    consoleScreen: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: consoleScreenTex,
      emissive: 0xffffff,
      emissiveMap: consoleScreenTex,
      emissiveIntensity: 1.35,
      roughness: 0.14,
      metalness: 0.1,
    }),
    observationGlass: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: observationGlassTex,
      emissive: 0xffffff,
      emissiveMap: observationGlassTex,
      emissiveIntensity: 1.05,
      roughness: 0.14,
      metalness: 0.22,
    }),

    // Enemy tactical PBR armor palettes (carbon-weave & brushed CNC contrast)
    swarmerHull: new THREE.MeshStandardMaterial({
      color: 0x262129,
      metalness: 0.65,
      roughness: 0.38,
      bumpMap: carbonBump,
      bumpScale: 0.026,
    }),
    swarmerAccent: new THREE.MeshStandardMaterial({
      color: 0xe26b42,
      metalness: 0.74,
      roughness: 0.28,
      bumpMap: metalBump,
      bumpScale: 0.02,
    }),
    sniperHull: new THREE.MeshStandardMaterial({
      color: 0x28313e,
      metalness: 0.72,
      roughness: 0.34,
      bumpMap: carbonBump,
      bumpScale: 0.022,
    }),
    sniperAccent: new THREE.MeshStandardMaterial({
      color: 0xe64d4d,
      metalness: 0.6,
      roughness: 0.28,
    }),
    chargerHull: new THREE.MeshStandardMaterial({
      color: 0x352e27,
      metalness: 0.68,
      roughness: 0.44,
      bumpMap: metalBump,
      bumpScale: 0.032,
      roughnessMap: metalRoughness,
    }),
    chargerProw: new THREE.MeshStandardMaterial({
      color: 0xefb94c,
      metalness: 0.82,
      roughness: 0.24,
      bumpMap: metalBump,
      bumpScale: 0.025,
    }),
    wardenHull: new THREE.MeshStandardMaterial({
      color: 0x475c73,
      metalness: 0.8,
      roughness: 0.3,
      bumpMap: metalBump,
      bumpScale: 0.03,
      roughnessMap: metalRoughness,
    }),
    wardenTrim: new THREE.MeshStandardMaterial({
      color: 0xa6c0d8,
      metalness: 0.9,
      roughness: 0.2,
    }),

    // Calibrated emissive energy cores (high emissiveIntensity triggers selective GPU bloom cleanly)
    glowEmerald: new THREE.MeshStandardMaterial({
      color: 0x62e0b6,
      emissive: 0x38c496,
      emissiveIntensity: 2.5,
      roughness: 0.16,
      metalness: 0.1,
    }),
    glowCopper: new THREE.MeshStandardMaterial({
      color: 0xffb382,
      emissive: 0xe67e46,
      emissiveIntensity: 2.5,
      roughness: 0.16,
      metalness: 0.1,
    }),
    glowCrimson: new THREE.MeshStandardMaterial({
      color: 0xff7676,
      emissive: 0xef4444,
      emissiveIntensity: 2.8,
      roughness: 0.15,
      metalness: 0.1,
    }),
    glowAmber: new THREE.MeshStandardMaterial({
      color: 0xffdc78,
      emissive: 0xf5b138,
      emissiveIntensity: 2.5,
      roughness: 0.16,
      metalness: 0.1,
    }),
    glowCyan: new THREE.MeshStandardMaterial({
      color: 0x99ecff,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.6,
      roughness: 0.16,
      metalness: 0.1,
    }),
    glowWarmLamp: new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffca82,
      emissiveIntensity: 3.1,
      roughness: 0.12,
      metalness: 0.05,
    }),
    hitFlash: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5eb,
      emissiveIntensity: 3.2,
      roughness: 0.2,
      metalness: 0.0,
    }),
    hazardStrip: new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.52,
      metalness: 0.24,
    }),
    hazardStripNS: new THREE.MeshStandardMaterial({
      map: hazardTexNS,
      roughness: 0.5,
      metalness: 0.22,
    }),
    hazardStripEW: new THREE.MeshStandardMaterial({
      map: hazardTexEW,
      roughness: 0.5,
      metalness: 0.22,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
    wardenShield,
    volumetricShaft,
    chargeLane,
    headlightCone: new THREE.MeshBasicMaterial({
      map: headlightTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    // Additive soft halo sprites (make lights & cores gleam even without post-processing!)
    haloWarm: new THREE.SpriteMaterial({
      map: radialGlowTex,
      color: 0xffcf88,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    haloCrimson: new THREE.SpriteMaterial({
      map: radialGlowTex,
      color: 0xff4d4d,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    haloCyan: new THREE.SpriteMaterial({
      map: radialGlowTex,
      color: 0x56d8ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    haloAmber: new THREE.SpriteMaterial({
      map: radialGlowTex,
      color: 0xffbe42,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    haloEmerald: new THREE.SpriteMaterial({
      map: radialGlowTex,
      color: 0x52e0b0,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    thrusterFlame,
    amberFlame,
    hpBarFrame: new THREE.MeshBasicMaterial({
      color: 0x0b1118,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    }),
  };

  const textures = {
    shadowTex,
    hazardTex,
    hazardTexNS,
    hazardTexEW,
    concreteBumpTex,
    floorRoughnessTex,
    floorOverlayTex,
    headlightTex,
    radialGlowTex,
    metalBump,
    metalRoughness,
    carbonBump,
    tireTreadBump,
    wallMap,
    wallBump,
    wallMapWide,
    wallBumpWide,
    consoleScreenTex,
    observationGlassTex,
  };

  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);

  const hpFrameGeo = new THREE.PlaneGeometry(1.24, 0.16);
  const hpFillGeo = new THREE.PlaneGeometry(1.16, 0.1);
  hpFillGeo.translate(0.58, 0, 0); // Left-anchored so scaling X drains cleanly from right to left

  function addContactShadow(group, diameter) {
    const disc = new THREE.Mesh(shadowGeo, materials.contactShadow);
    disc.scale.set(diameter, 1, diameter);
    disc.position.y = 0.028;
    disc.renderOrder = 1;
    group.add(disc);
    return disc;
  }

  function createEnemyHealthBar(yHeight) {
    const barGroup = new THREE.Group();
    barGroup.position.set(0, yHeight, 0);
    barGroup.visible = false;

    const frame = new THREE.Mesh(hpFrameGeo, materials.hpBarFrame);
    frame.renderOrder = 10;
    barGroup.add(frame);

    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x52c4a0,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(hpFillGeo, fillMat);
    fill.position.set(-0.58, 0, 0.008);
    fill.renderOrder = 11;
    barGroup.add(fill);

    barGroup.userData = { fill, fillMat };
    return barGroup;
  }

  const animatedShaders = [wardenShield, volumetricShaft, chargeLane, thrusterFlame, amberFlame];

  return {
    materials,
    textures,
    animatedShaders,
    shadowGeo,
    hpFrameGeo,
    hpFillGeo,
    addContactShadow,
    createEnemyHealthBar,
    dispose() {
      shadowGeo.dispose();
      hpFrameGeo.dispose();
      hpFillGeo.dispose();
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}

function markShadows(group, cast = true, receive = true) {
  group.traverse((child) => {
    if (child.isMesh && !child.material?.transparent && !child.userData?.noShadow) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

// ── 1. PLAYER PULSE ROVER (18-Part Chamfered CNC Mechatronic Rover) ──
export function createPlayerRoverModel(assets) {
  const { materials, addContactShadow } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 2.45);

  const body = new THREE.Group();
  root.add(body);

  // Chamfered lower armored chassis hull
  const chassis = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.34, 1.06, 2, 0.06), materials.matteSteel);
  chassis.position.set(0, 0.35, 0);
  body.add(chassis);

  // Recessed side armored radiator cowls
  const sidePodGeo = new RoundedBoxGeometry(0.92, 0.18, 0.14, 2, 0.03);
  for (const sz of [-0.54, 0.54]) {
    const pod = new THREE.Mesh(sidePodGeo, materials.darkAlloy);
    pod.position.set(-0.02, 0.36, sz);
    body.add(pod);
  }

  // Chamfered anodized copper CNC upper deck plate
  const deck = new THREE.Mesh(new RoundedBoxGeometry(1.24, 0.15, 0.9, 2, 0.045), materials.anodizedCopper);
  deck.position.set(-0.04, 0.57, 0);
  body.add(deck);

  // Rear machined cooling heat-sink fin array (4 crisp aluminum fins)
  const finGeo = new THREE.BoxGeometry(0.05, 0.14, 0.62);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, materials.brushedSteel);
    fin.position.set(-0.62 + i * 0.09, 0.64, 0);
    body.add(fin);
  }

  // Front armored bumper wedge + brushed skid bar + twin glowing headlights
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.24, 0.98, 2, 0.05), materials.brushedSteel);
  bumper.position.set(0.77, 0.31, 0);
  body.add(bumper);

  const skidBar = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.08, 0.84, 2, 0.025), materials.polishedBrass);
  skidBar.position.set(0.9, 0.22, 0);
  body.add(skidBar);

  for (const hz of [-0.32, 0.32]) {
    const lamp = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.09, 0.16, 2, 0.02), materials.glowWarmLamp);
    lamp.position.set(0.89, 0.36, hz);
    body.add(lamp);

    const halo = new THREE.Sprite(materials.haloWarm);
    halo.scale.set(0.45, 0.45, 1);
    halo.position.set(0.96, 0.36, hz);
    body.add(halo);
  }

  // 4 Articulated suspension wishbones + deep-treaded tires + machined brass lug hubs
  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.24, 20);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.255, 14);
  rimGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.275, 8);
  hubGeo.rotateX(Math.PI / 2);
  const armGeo = new RoundedBoxGeometry(0.14, 0.09, 0.32, 2, 0.02);

  const wheels = [];
  const wheelOffsets = [
    [0.5, 0.26, 0.64],
    [0.5, 0.26, -0.64],
    [-0.5, 0.26, 0.64],
    [-0.5, 0.26, -0.64],
  ];
  for (const [wx, wy, wz] of wheelOffsets) {
    const arm = new THREE.Mesh(armGeo, materials.brushedSteel);
    arm.position.set(wx, wy + 0.06, wz * 0.68);
    body.add(arm);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, materials.rubberTire);
    const rim = new THREE.Mesh(rimGeo, materials.darkAlloy);
    const hub = new THREE.Mesh(hubGeo, materials.polishedBrass);
    wheelGroup.add(tire, rim, hub);
    body.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  // Twin rear plasma thruster cowls + custom GLSL soft feathered exhaust plumes
  const thrusterGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.28, 12);
  thrusterGeo.rotateZ(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.115, 0.56, 12, 1, true);
  flameGeo.rotateZ(Math.PI / 2);
  flameGeo.translate(-0.28, 0, 0);

  const thrusterGlowMat = materials.glowCyan.clone();
  const thrusterFlameMat = materials.thrusterFlame;
  const thrusterFlames = [];
  for (const tz of [-0.27, 0.27]) {
    const nozzle = new THREE.Mesh(thrusterGeo, materials.darkAlloy);
    nozzle.position.set(-0.84, 0.38, tz);
    body.add(nozzle);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), thrusterGlowMat);
    core.position.set(-0.95, 0.38, tz);
    body.add(core);

    const flame = new THREE.Mesh(flameGeo, thrusterFlameMat);
    flame.position.set(-0.94, 0.38, tz);
    flame.userData.noShadow = true;
    body.add(flame);
    thrusterFlames.push(flame);
  }

  // Independently rotating chamfered upper weapon turret (local +X is barrel forward)
  const turret = new THREE.Group();
  turret.position.set(0, 0.64, 0);
  root.add(turret);

  const turretRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.53, 0.14, 16), materials.darkAlloy);
  turretRing.position.y = 0.07;
  turret.add(turretRing);

  const turretHousing = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.32, 0.68, 2, 0.065), materials.matteSteel);
  turretHousing.position.set(-0.04, 0.28, 0);
  turret.add(turretHousing);

  // Side armor cheek plates on turret
  const cheekGeo = new RoundedBoxGeometry(0.54, 0.2, 0.1, 2, 0.03);
  for (const cz of [-0.36, 0.36]) {
    const cheek = new THREE.Mesh(cheekGeo, materials.anodizedCopper);
    cheek.position.set(-0.02, 0.27, cz);
    turret.add(cheek);
  }

  // Glossy dark sensor visor + twin glowing optical pupils
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.13, 0.52, 2, 0.03), materials.glossyVisor);
  visor.position.set(0.37, 0.32, 0);
  turret.add(visor);

  for (const ez of [-0.14, 0.14]) {
    const optic = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), materials.glowEmerald);
    optic.position.set(0.45, 0.32, ez);
    turret.add(optic);
  }

  // Top capacitor core crystal framed by twin machined brass rails (shifts color with weapon!)
  const weaponAccentMat = materials.glowCopper.clone();
  const coreCrystal = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.11, 0.24, 2, 0.03), weaponAccentMat);
  coreCrystal.position.set(-0.14, 0.46, 0);
  turret.add(coreCrystal);

  const railTrimGeo = new RoundedBoxGeometry(0.48, 0.06, 0.05, 2, 0.015);
  for (const rz of [-0.16, 0.16]) {
    const railTrim = new THREE.Mesh(railTrimGeo, materials.polishedBrass);
    railTrim.position.set(-0.14, 0.46, rz);
    turret.add(railTrim);
  }

  // Articulated whip telemetry antenna with glowing tip beacon
  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(-0.36, 0.44, -0.24);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.62, 6), materials.brushedSteel);
  mast.position.y = 0.31;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), materials.glowAmber);
  beacon.position.y = 0.64;
  antennaPivot.add(mast, beacon);
  turret.add(antennaPivot);

  // Recoiling dual-barrel rifled cannon with cooling shrouds & slotted muzzle brakes
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0.42, 0.25, 0);
  turret.add(barrelGroup);

  const barrelGeo = new THREE.CylinderGeometry(0.052, 0.066, 0.94, 12);
  barrelGeo.rotateZ(Math.PI / 2);
  const shroudGeo = new RoundedBoxGeometry(0.36, 0.13, 0.13, 2, 0.025);
  const muzzleGeo = new THREE.CylinderGeometry(0.078, 0.072, 0.14, 10);
  muzzleGeo.rotateZ(Math.PI / 2);

  for (const bz of [-0.14, 0.14]) {
    const shroud = new THREE.Mesh(shroudGeo, materials.darkAlloy);
    shroud.position.set(0.18, 0, bz);
    const tube = new THREE.Mesh(barrelGeo, materials.brushedSteel);
    tube.position.set(0.46, 0, bz);
    const brake = new THREE.Mesh(muzzleGeo, weaponAccentMat);
    brake.position.set(0.92, 0, bz);
    barrelGroup.add(shroud, tube, brake);
  }

  // Soft feathered LED headlight projection sweep on the bay floor
  const lightSweepGeo = new THREE.PlaneGeometry(4.8, 2.75);
  lightSweepGeo.rotateX(-Math.PI / 2);
  const lightSweep = new THREE.Mesh(lightSweepGeo, materials.headlightCone);
  lightSweep.position.set(2.75, -0.58, 0);
  lightSweep.renderOrder = 2;
  lightSweep.userData.noShadow = true;
  turret.add(lightSweep);

  markShadows(root, true, true);
  root.userData = {
    body,
    turret,
    barrelGroup,
    wheels,
    thrusterFlames,
    antennaPivot,
    weaponAccentMat,
    thrusterGlowMat,
    thrusterFlameMat,
  };
  return root;
}

// ── 2. SWARMER DRONE (Chamfered Swept-Wing Carbon-Weave Hover Interceptor) ──
export function createSwarmerModel(assets) {
  const { materials, addContactShadow, createEnemyHealthBar } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 1.55);

  const hoverGroup = new THREE.Group();
  hoverGroup.position.y = 0.64;
  root.add(hoverGroup);

  // Sleek chamfered carbon-weave central fuselage
  const core = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.3, 0.56, 2, 0.08), materials.swarmerHull);
  hoverGroup.add(core);

  // Beveled nose cowling
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 6), materials.swarmerHull);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.5, -0.02, 0);
  hoverGroup.add(nose);

  // Copper armored spine ridge + dorsal louver
  const spine = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.14, 0.24, 2, 0.035), materials.swarmerAccent);
  spine.position.set(-0.06, 0.18, 0);
  hoverGroup.add(spine);

  // Forward-swept interceptor wings + twin intake pods
  const wingGeo = new RoundedBoxGeometry(0.72, 0.08, 0.3, 2, 0.025);
  const podGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.42, 8);
  podGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, materials.swarmerAccent);
    wing.position.set(-0.04, 0.02, side * 0.52);
    wing.rotation.y = -side * 0.38;
    wing.rotation.x = side * 0.1;
    hoverGroup.add(wing);

    const pod = new THREE.Mesh(podGeo, materials.darkAlloy);
    pod.position.set(0.06, -0.04, side * 0.48);
    hoverGroup.add(pod);
  }

  // Glowing crimson optical cyclops eye + additive crimson halo
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), materials.glowCrimson);
  eye.position.set(0.54, 0.02, 0);
  hoverGroup.add(eye);

  const eyeHalo = new THREE.Sprite(materials.haloCrimson);
  eyeHalo.scale.set(0.56, 0.56, 1);
  eyeHalo.position.set(0.62, 0.02, 0);
  hoverGroup.add(eyeHalo);

  // Spinning under-mounted plasma ducted turbine ring
  const rotorRing = new THREE.Group();
  rotorRing.position.y = -0.22;
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18), materials.glowCopper);
  torus.rotation.x = Math.PI / 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.02, 0.09), materials.brushedSteel);
  rotorRing.add(torus, blade);
  hoverGroup.add(rotorRing);

  const healthBar = createEnemyHealthBar(1.38);
  root.add(healthBar);

  markShadows(root, true, true);
  root.userData = { hoverGroup, baseHoverY: 0.64, rotorRing, healthBar };
  return root;
}

// ── 3. SNIPER DRONE (Asymmetric Stealth Rail-Artillery Platform + 3D Laser Telegraph) ──
export function createSniperModel(assets) {
  const { materials, addContactShadow, createEnemyHealthBar } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 1.8);

  const hoverGroup = new THREE.Group();
  hoverGroup.position.y = 0.8;
  root.add(hoverGroup);

  // Chamfered carbon-weave main hull
  const hull = new THREE.Mesh(new RoundedBoxGeometry(0.94, 0.34, 0.78, 2, 0.06), materials.sniperHull);
  hoverGroup.add(hull);

  // Stabilizer wing pods with crimson cooling fins
  const podGeo = new RoundedBoxGeometry(0.62, 0.22, 0.24, 2, 0.04);
  const finGeo = new THREE.BoxGeometry(0.46, 0.05, 0.14);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, materials.sniperAccent);
    pod.position.set(-0.18, 0, side * 0.54);
    hoverGroup.add(pod);

    const fin = new THREE.Mesh(finGeo, materials.darkAlloy);
    fin.position.set(-0.2, 0.14, side * 0.54);
    hoverGroup.add(fin);
  }

  // Top glossy targeting optic dome + brass collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.07, 14), materials.polishedBrass);
  collar.position.set(0.06, 0.2, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), materials.glossyVisor);
  dome.position.set(0.06, 0.22, 0);
  hoverGroup.add(collar, dome);

  // Twin electromagnetic parallel railgun barrels + glowing amber accelerator coils
  const railGeo = new RoundedBoxGeometry(1.36, 0.065, 0.065, 2, 0.015);
  for (const rz of [-0.09, 0.09]) {
    const rail = new THREE.Mesh(railGeo, materials.brushedSteel);
    rail.position.set(0.92, 0, rz);
    hoverGroup.add(rail);
  }

  const coilGeo = new THREE.BoxGeometry(0.1, 0.13, 0.14);
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(coilGeo, materials.glowAmber);
    coil.position.set(0.56 + i * 0.34, 0, 0);
    hoverGroup.add(coil);
  }

  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), materials.glowCrimson);
  lens.position.set(1.58, 0, 0);
  hoverGroup.add(lens);

  const lensHalo = new THREE.Sprite(materials.haloCrimson);
  lensHalo.scale.set(0.54, 0.54, 1);
  lensHalo.position.set(1.64, 0, 0);
  hoverGroup.add(lensHalo);

  // 3D Pulsing Laser Sight Telegraph (hidden unless sniper.state === 'telegraph')
  const laserGeo = new THREE.CylinderGeometry(0.032, 0.032, 20, 6);
  laserGeo.rotateZ(Math.PI / 2);
  laserGeo.translate(10, 0, 0);
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const laserSight = new THREE.Mesh(laserGeo, laserMat);
  laserSight.position.set(1.58, 0, 0);
  laserSight.visible = false;
  laserSight.userData.noShadow = true;
  hoverGroup.add(laserSight);

  const healthBar = createEnemyHealthBar(1.62);
  root.add(healthBar);

  markShadows(root, true, true);
  root.userData = { hoverGroup, baseHoverY: 0.8, laserSight, laserMat, healthBar };
  return root;
}

// ── 4. CHARGER DRONE (Heavy Armored Siege-Ram + Animated GLSL Hazard Corridor) ──
export function createChargerModel(assets) {
  const { materials, addContactShadow, createEnemyHealthBar } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 2.05);

  const hoverGroup = new THREE.Group();
  hoverGroup.position.y = 0.58;
  root.add(hoverGroup);

  // Heavy chamfered industrial engine chassis
  const hull = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.48, 0.98, 2, 0.07), materials.chargerHull);
  hoverGroup.add(hull);

  // Side armored piston guards
  const guardGeo = new RoundedBoxGeometry(0.84, 0.34, 0.16, 2, 0.04);
  for (const side of [-1, 1]) {
    const guard = new THREE.Mesh(guardGeo, materials.darkAlloy);
    guard.position.set(0.04, -0.02, side * 0.54);
    hoverGroup.add(guard);
  }

  // Heavy sloped armored battering prow
  const prow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.66, 0.78, 4), materials.chargerProw);
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(0.88, -0.02, 0);
  hoverGroup.add(prow);

  // Glowing supercharger intake vents on prow flanks
  for (const side of [-1, 1]) {
    const vent = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.14, 0.08, 2, 0.02), materials.glowAmber);
    vent.position.set(0.54, 0.06, side * 0.44);
    hoverGroup.add(vent);
  }

  // Twin machined steel battering tusks
  const hornGeo = new THREE.ConeGeometry(0.12, 0.6, 8);
  hornGeo.rotateZ(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, materials.brushedSteel);
    horn.position.set(0.92, 0.1, side * 0.46);
    hoverGroup.add(horn);
  }

  // Chamfered hazard roof plate
  const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.13, 0.76, 2, 0.025), materials.hazardStrip);
  stripe.position.set(-0.08, 0.29, 0);
  hoverGroup.add(stripe);

  // Twin rear heavy plasma boosters + flame cones
  const cowlGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.26, 10);
  cowlGeo.rotateZ(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.135, 0.64, 12, 1, true);
  flameGeo.rotateZ(Math.PI / 2);
  flameGeo.translate(-0.32, 0, 0);

  const thrusterFlames = [];
  for (const bz of [-0.3, 0.3]) {
    const cowl = new THREE.Mesh(cowlGeo, materials.darkAlloy);
    cowl.position.set(-0.62, 0.02, bz);
    hoverGroup.add(cowl);

    const booster = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), materials.glowAmber);
    booster.position.set(-0.7, 0.02, bz);
    hoverGroup.add(booster);

    const flame = new THREE.Mesh(flameGeo, materials.amberFlame);
    flame.position.set(-0.72, 0.02, bz);
    flame.userData.noShadow = true;
    hoverGroup.add(flame);
    thrusterFlames.push(flame);
  }

  // Custom GLSL Animated Scrolling Hazard Charge Corridor Telegraph
  const laneGeo = new THREE.PlaneGeometry(12.2, 1.5);
  laneGeo.rotateX(-Math.PI / 2);
  laneGeo.translate(6.6, 0.055, 0);
  const chargeLane = new THREE.Mesh(laneGeo, materials.chargeLane);
  chargeLane.visible = false;
  chargeLane.renderOrder = 3;
  chargeLane.userData.noShadow = true;
  root.add(chargeLane);

  const healthBar = createEnemyHealthBar(1.52);
  root.add(healthBar);

  markShadows(root, true, true);
  root.userData = { hoverGroup, baseHoverY: 0.58, chargeLane, thrusterFlames, healthBar };
  return root;
}

// ── 5. SHIELDED WARDEN (Hexagonal Armored Dreadnought + Custom GLSL Hex Fresnel Shield) ──
export function createWardenModel(assets) {
  const { materials, addContactShadow, createEnemyHealthBar } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 2.5);

  const hoverGroup = new THREE.Group();
  hoverGroup.position.y = 0.74;
  root.add(hoverGroup);

  // Heavy hexagonal armored core
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.92, 0.66, 6), materials.wardenHull);
  hoverGroup.add(core);

  // Beveled lower armored skirt ring
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 0.84, 0.16, 6), materials.darkAlloy);
  skirt.position.y = -0.34;
  hoverGroup.add(skirt);

  // Top metallic bastion crown
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.24, 6), materials.wardenTrim);
  crown.position.y = 0.44;
  hoverGroup.add(crown);

  // Chamfered armored shoulder shield-emitter pauldrons + brass emitter prongs
  const pauldronGeo = new RoundedBoxGeometry(0.68, 0.44, 0.36, 2, 0.06);
  const prongGeo = new RoundedBoxGeometry(0.32, 0.14, 0.14, 2, 0.03);
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(pauldronGeo, materials.wardenTrim);
    p.position.set(0.06, 0.08, side * 0.88);
    hoverGroup.add(p);

    const prong = new THREE.Mesh(prongGeo, materials.polishedBrass);
    prong.position.set(0.46, 0.08, side * 0.88);
    hoverGroup.add(prong);
  }

  // Exposed rear glowing cryo-core reactor (unmistakable flanking weakspot + additive cyan halo!)
  const reactorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 12), materials.darkAlloy);
  reactorHousing.rotation.z = Math.PI / 2;
  reactorHousing.position.set(-0.78, 0.04, 0);
  hoverGroup.add(reactorHousing);

  const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), materials.glowCyan);
  reactor.position.set(-0.88, 0.04, 0);
  hoverGroup.add(reactor);

  const reactorHalo = new THREE.Sprite(materials.haloCyan);
  reactorHalo.scale.set(0.92, 0.92, 1);
  reactorHalo.position.set(-0.96, 0.04, 0);
  hoverGroup.add(reactorHalo);

  // Rotating dorsal radar/beacon spire
  const radarSpire = new THREE.Group();
  radarSpire.position.y = 0.6;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), materials.glowAmber);
  const dish = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.07, 0.14, 2, 0.02), materials.polishedBrass);
  dish.position.y = 0.08;
  radarSpire.add(beacon, dish);
  hoverGroup.add(radarSpire);

  // Custom GLSL Animated Hexagonal Fresnel Energy Shield matching ENEMY_SPECS.warden.shieldHalfAngle
  const halfAngle = ENEMY_SPECS.warden.shieldHalfAngle;
  const shieldGeo = new THREE.CylinderGeometry(
    1.22,
    1.26,
    1.0,
    24,
    1,
    true,
    Math.PI * 0.5 - halfAngle,
    halfAngle * 2
  );
  const shieldMesh = new THREE.Mesh(shieldGeo, materials.wardenShield);
  shieldMesh.position.y = 0.04;
  shieldMesh.renderOrder = 4;
  shieldMesh.userData.noShadow = true;
  hoverGroup.add(shieldMesh);

  // Machined brass upper/lower emitter rim arcs framing the holographic shield
  const rimGeo = new THREE.TorusGeometry(1.24, 0.048, 8, 24, halfAngle * 2);
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.rotateY(-halfAngle);
  const rimTop = new THREE.Mesh(rimGeo, materials.polishedBrass);
  rimTop.position.y = 0.54;
  const rimBot = new THREE.Mesh(rimGeo, materials.polishedBrass);
  rimBot.position.y = -0.46;
  hoverGroup.add(rimTop, rimBot);

  const healthBar = createEnemyHealthBar(1.88);
  root.add(healthBar);

  markShadows(root, true, true);
  root.userData = { hoverGroup, baseHoverY: 0.74, shieldMesh, radarSpire, healthBar };
  return root;
}

// ── 6. PICKUPS (Multi-Layered Signal Core Crystal & Armored Repair Med-Pod) ──
export function createPickupModel(kind, assets) {
  const { materials, addContactShadow } = assets;
  const root = new THREE.Group();
  addContactShadow(root, 1.25);

  const spinGroup = new THREE.Group();
  spinGroup.position.y = 0.72;
  root.add(spinGroup);

  if (kind === 'repair') {
    const bar1 = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.18, 0.18, 2, 0.04), materials.glowEmerald);
    const bar2 = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.6, 0.18, 2, 0.04), materials.glowEmerald);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.042, 8, 22), materials.brushedSteel);
    const halo = new THREE.Sprite(materials.haloEmerald);
    halo.scale.set(1.25, 1.25, 1);
    spinGroup.add(bar1, bar2, ring, halo);
  } else {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), materials.glowAmber);
    crystal.scale.set(0.84, 1.28, 0.84);
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 8, 22), materials.polishedBrass);
    ringOuter.rotation.x = Math.PI / 3;
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 8, 20), materials.brushedSteel);
    ringInner.rotation.y = Math.PI / 3;
    const halo = new THREE.Sprite(materials.haloAmber);
    halo.scale.set(1.3, 1.3, 1);
    spinGroup.add(crystal, ringOuter, ringInner, halo);
  }

  root.userData = { spinGroup };
  return root;
}

// ── 7. 3D FLOOR AIMING RETICLE (Segmented Tactical Crosshair) ──
export function createAimReticleModel() {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xd67a4b,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const outer = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.58, 28), ringMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.045;

  const inner = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 16), ringMat);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.048;

  // 4 Cardinal tactical tick marks
  const tickGeo = new THREE.PlaneGeometry(0.22, 0.06);
  tickGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(tickGeo, ringMat);
    tick.position.set(Math.cos(a) * 0.68, 0.048, Math.sin(a) * 0.68);
    tick.rotation.y = -a;
    group.add(tick);
  }

  group.add(outer, inner);
  group.userData = { ringMat };
  return group;
}

// ── Helper: Detailed Multi-Rack Robotics Diagnostic Console Assembly ──
function createDiagnosticConsole(assets, x, z, rotY, width, height, depth, accentMat) {
  const { materials } = assets;
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;

  // Main chamfered armored cabinet body
  const cabinet = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, 0.08), materials.darkAlloy);
  cabinet.position.y = height * 0.5;
  grp.add(cabinet);

  // Heavy industrial concrete-anchored base plinth
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(width + 0.16, 0.22, depth + 0.16, 2, 0.04),
    materials.matteSteel
  );
  plinth.position.y = 0.11;
  grp.add(plinth);

  // Top cooling louver hood
  const hood = new THREE.Mesh(
    new RoundedBoxGeometry(width * 0.88, 0.18, depth * 0.86, 2, 0.04),
    materials.matteSteel
  );
  hood.position.y = height + 0.08;
  grp.add(hood);

  // Recessed glowing telemetry oscilloscope screen on front face
  const screenW = Math.min(width * 0.72, 2.2);
  const screenH = Math.min(height * 0.44, 1.05);
  const bezel = new THREE.Mesh(
    new RoundedBoxGeometry(screenW + 0.18, screenH + 0.16, 0.12, 2, 0.03),
    materials.brushedSteel
  );
  bezel.position.set(0, height * 0.64, depth * 0.5 + 0.02);
  grp.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), materials.consoleScreen);
  screen.position.set(0, height * 0.64, depth * 0.5 + 0.085);
  screen.userData.noShadow = true;
  grp.add(screen);

  // Lower recessed status LED bar + brushed control handle
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 0.08, 0.06), accentMat);
  ledStrip.position.set(0, height * 0.28, depth * 0.5 + 0.03);
  grp.add(ledStrip);

  return grp;
}

// ── 8. AAA GROUNDED 3D ROBOTICS TEST BAY ENVIRONMENT ──
export function createArenaEnvironment(assets, maxAnisotropy = 4) {
  const { materials, textures } = assets;
  const envGroup = new THREE.Group();

  // Outer industrial facility surround concrete floor (blends seamlessly into horizon fog)
  const surroundMat = new THREE.MeshStandardMaterial({
    color: 0x131922,
    roughness: 0.84,
    metalness: 0.2,
    roughnessMap: textures.floorRoughnessTex,
  });
  const surroundFloor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), surroundMat);
  surroundFloor.rotation.x = -Math.PI / 2;
  surroundFloor.position.y = -0.06;
  surroundFloor.receiveShadow = true;
  envGroup.add(surroundFloor);

  // Main robotics test bay concrete floor with photographic texture + bump + organic specular roughness map
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1ea,
    roughness: 0.82,
    metalness: 0.15,
    bumpMap: textures.concreteBumpTex,
    bumpScale: 0.065,
    roughnessMap: textures.floorRoughnessTex,
  });

  const textureLoader = new THREE.TextureLoader();
  textureLoader.load(
    '/src/assets/images/arena_robotics_floor_1796051191523.jpg',
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      floorMat.map = tex;
      floorMat.color.setHex(0xc6d0dc); // Moody industrial contrast so glowing plasma bolts & BAY 04 markings pop
      floorMat.needsUpdate = true;
    },
    undefined,
    () => {
      floorMat.color.setHex(0x28323e);
    }
  );

  const arenaFloor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_W_3D + 2.4, ARENA_D_3D + 2.4), floorMat);
  arenaFloor.rotation.x = -Math.PI / 2;
  arenaFloor.position.y = 0;
  arenaFloor.receiveShadow = true;
  envGroup.add(arenaFloor);

  // Calibration grid, azimuth compass & BAY 04 stencil decal over playable zone
  const gridMat = new THREE.MeshBasicMaterial({
    map: textures.floorOverlayTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(PLAY_W_3D + 0.8, PLAY_D_3D + 0.8), gridMat);
  gridPlane.rotation.x = -Math.PI / 2;
  gridPlane.position.y = 0.015;
  gridPlane.userData.noShadow = true;
  envGroup.add(gridPlane);

  // Chamfered perimeter safety barrier walls framing PLAY_W_3D x PLAY_D_3D
  const halfW = PLAY_W_3D * 0.5 + 0.55;
  const halfD = PLAY_D_3D * 0.5 + 0.55;
  const wallH = 0.84;
  const wallThick = 0.74;

  const northSouthGeo = new RoundedBoxGeometry(PLAY_W_3D + 1.8, wallH, wallThick, 2, 0.08);
  const eastWestGeo = new RoundedBoxGeometry(wallThick, wallH, PLAY_D_3D + 0.4, 2, 0.08);

  const northWall = new THREE.Mesh(northSouthGeo, materials.matteSteel);
  northWall.position.set(0, wallH * 0.5, -halfD);
  const southWall = new THREE.Mesh(northSouthGeo, materials.matteSteel);
  southWall.position.set(0, wallH * 0.5, halfD);
  const westWall = new THREE.Mesh(eastWestGeo, materials.matteSteel);
  westWall.position.set(-halfW, wallH * 0.5, 0);
  const eastWall = new THREE.Mesh(eastWestGeo, materials.matteSteel);
  eastWall.position.set(halfW, wallH * 0.5, 0);
  envGroup.add(northWall, southWall, westWall, eastWall);

  // Recessed glowing LED edge strips running along the inner perimeter curbs
  const ledNSGeo = new THREE.BoxGeometry(PLAY_W_3D - 0.8, 0.075, 0.06);
  const ledEWGeo = new THREE.BoxGeometry(0.06, 0.075, PLAY_D_3D - 0.8);
  const ledN = new THREE.Mesh(ledNSGeo, materials.glowAmber);
  ledN.position.set(0, 0.44, -halfD + wallThick * 0.5 + 0.01);
  const ledS = new THREE.Mesh(ledNSGeo, materials.glowAmber);
  ledS.position.set(0, 0.44, halfD - wallThick * 0.5 - 0.01);
  const ledW = new THREE.Mesh(ledEWGeo, materials.glowEmerald);
  ledW.position.set(-halfW + wallThick * 0.5 + 0.01, 0.44, 0);
  const ledE = new THREE.Mesh(ledEWGeo, materials.glowEmerald);
  ledE.position.set(halfW - wallThick * 0.5 - 0.01, 0.44, 0);
  envGroup.add(ledN, ledS, ledW, ledE);

  // Chamfered 45° hazard chevron bumper rails along top of perimeter curbs
  const stripN = new THREE.Mesh(new RoundedBoxGeometry(PLAY_W_3D + 1.1, 0.22, 0.78, 2, 0.03), materials.hazardStripNS);
  stripN.position.set(0, wallH + 0.06, -halfD);
  const stripS = new THREE.Mesh(new RoundedBoxGeometry(PLAY_W_3D + 1.1, 0.22, 0.78, 2, 0.03), materials.hazardStripNS);
  stripS.position.set(0, wallH + 0.06, halfD);

  const stripW = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.22, PLAY_D_3D + 0.2, 2, 0.03), materials.hazardStripEW);
  stripW.position.set(-halfW, wallH + 0.06, 0);
  const stripE = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.22, PLAY_D_3D + 0.2, 2, 0.03), materials.hazardStripEW);
  stripE.position.set(halfW, wallH + 0.06, 0);
  envGroup.add(stripN, stripS, stripW, stripE);

  // Heavy chamfered corner steel gantry columns + beacon lamps + halo sprites
  const backColGeo = new RoundedBoxGeometry(1.42, 6.8, 1.42, 2, 0.1);
  const frontColGeo = new RoundedBoxGeometry(1.42, 2.05, 1.42, 2, 0.1);
  const colFootGeo = new RoundedBoxGeometry(1.86, 0.46, 1.86, 2, 0.06);
  const capGeo = new RoundedBoxGeometry(1.72, 0.36, 1.72, 2, 0.06);
  const lampGeo = new RoundedBoxGeometry(0.84, 0.24, 0.84, 2, 0.04);

  const corners = [
    [-halfW - 0.65, -halfD - 0.65],
    [halfW + 0.65, -halfD - 0.65],
    [-halfW - 0.65, halfD + 0.65],
    [halfW + 0.65, halfD + 0.65],
  ];
  for (let i = 0; i < corners.length; i++) {
    const [cx, cz] = corners[i];
    const isBack = cz < 0;
    const colH = isBack ? 6.8 : 2.05;

    const foot = new THREE.Mesh(colFootGeo, materials.matteSteel);
    foot.position.set(cx, 0.23, cz);
    envGroup.add(foot);

    const col = new THREE.Mesh(isBack ? backColGeo : frontColGeo, materials.darkAlloy);
    col.position.set(cx, colH * 0.5, cz);
    envGroup.add(col);

    const cap = new THREE.Mesh(capGeo, materials.anodizedCopper);
    cap.position.set(cx, colH + 0.16, cz);
    envGroup.add(cap);

    const lamp = new THREE.Mesh(lampGeo, isBack ? materials.glowAmber : materials.glowEmerald);
    lamp.position.set(cx, colH + 0.42, cz);
    envGroup.add(lamp);

    const lampHalo = new THREE.Sprite(isBack ? materials.haloAmber : materials.haloEmerald);
    lampHalo.scale.set(2.2, 2.2, 1);
    lampHalo.position.set(cx, colH + 0.5, cz);
    envGroup.add(lampHalo);
  }

  // ── NORTH CORRUGATED STEEL BLAST WALL + OBSERVATION BAY WINDOWS ──
  const backWallZ = -halfD - 4.4;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(PLAY_W_3D + 20, 11.5, 0.7), materials.industrialWall);
  backWall.position.set(0, 5.75, backWallZ);
  envGroup.add(backWall);

  // Structural steel vertical pilasters along blast wall
  const pilasterGeo = new RoundedBoxGeometry(0.82, 11.5, 1.05, 2, 0.06);
  for (let px = -18; px <= 18; px += 9) {
    const pil = new THREE.Mesh(pilasterGeo, materials.darkAlloy);
    pil.position.set(px, 5.75, backWallZ + 0.22);
    envGroup.add(pil);
  }

  // 3 Illuminated upper observation-room viewport windows with dark mullions
  for (const wx of [-9, 0, 9]) {
    const frame = new THREE.Mesh(new RoundedBoxGeometry(6.4, 2.35, 0.4, 2, 0.06), materials.darkAlloy);
    frame.position.set(wx, 8.2, backWallZ + 0.35);
    envGroup.add(frame);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.85), materials.observationGlass);
    glass.position.set(wx, 8.2, backWallZ + 0.56);
    glass.userData.noShadow = true;
    envGroup.add(glass);

    // Vertical window mullions
    for (const mx of [-1.45, 1.45]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 0.14), materials.darkAlloy);
      mullion.position.set(wx + mx, 8.2, backWallZ + 0.58);
      envGroup.add(mullion);
    }
  }

  // ── TRUE OPEN-LATTICE CROSS-BRACED OVERHEAD BRIDGE CRANE TRUSS ──
  const trussSpan = PLAY_W_3D + 4.4;
  const trussZ = -halfD - 0.65;
  const chordGeo = new RoundedBoxGeometry(trussSpan, 0.34, 0.56, 2, 0.04);

  const lowerChord = new THREE.Mesh(chordGeo, materials.matteSteel);
  lowerChord.position.set(0, 5.75, trussZ);
  const upperChord = new THREE.Mesh(chordGeo, materials.matteSteel);
  upperChord.position.set(0, 7.05, trussZ);
  envGroup.add(lowerChord, upperChord);

  // Open-lattice vertical & diagonal steel X-bracing struts across 10 structural bays
  const bayCount = 10;
  const bayW = trussSpan / bayCount;
  const diagLen = Math.hypot(bayW * 0.5, 1.24);
  const diagAngle = Math.atan2(1.24, bayW * 0.5);
  const strutGeo = new THREE.BoxGeometry(0.14, 1.28, 0.24);
  const diagGeo = new THREE.BoxGeometry(diagLen, 0.11, 0.2);

  for (let i = 0; i <= bayCount; i++) {
    const sx = -trussSpan * 0.5 + i * bayW;
    const vert = new THREE.Mesh(strutGeo, materials.darkAlloy);
    vert.position.set(sx, 6.4, trussZ);
    envGroup.add(vert);

    if (i < bayCount) {
      const midX = sx + bayW * 0.5;
      const d1 = new THREE.Mesh(diagGeo, materials.brushedSteel);
      d1.position.set(midX, 6.4, trussZ);
      d1.rotation.z = diagAngle;
      const d2 = new THREE.Mesh(diagGeo, materials.brushedSteel);
      d2.position.set(midX, 6.4, trussZ);
      d2.rotation.z = -diagAngle;
      envGroup.add(d1, d2);
    }
  }

  // Industrial hazard-yellow overhead bridge crane hoist trolley
  const hoistTrolley = new THREE.Group();
  hoistTrolley.position.set(5.4, 5.45, trussZ + 0.1);
  const trolleyBody = new THREE.Mesh(new RoundedBoxGeometry(2.5, 0.72, 1.12, 2, 0.06), materials.craneYellow);
  const hoistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 12), materials.darkAlloy);
  hoistDrum.rotation.z = Math.PI / 2;
  hoistDrum.position.y = -0.35;
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), materials.brushedSteel);
  cable.position.y = -0.95;
  const hookBlock = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.44, 0.34, 2, 0.04), materials.hazardStrip);
  hookBlock.position.y = -1.55;
  hoistTrolley.add(trolleyBody, hoistDrum, cable, hookBlock);
  envGroup.add(hoistTrolley);

  // 4 Overhead Bay Floodlight Fixtures + Additive Glow Halos + Custom GLSL Volumetric Light Shafts
  const floodXs = [-11.5, -3.8, 3.8, 11.5];
  const shaftGeo = new THREE.PlaneGeometry(5.6, 6.6);
  for (const fx of floodXs) {
    const housing = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.32, 0.62, 2, 0.04), materials.darkAlloy);
    housing.position.set(fx, 5.42, trussZ + 0.36);
    housing.rotation.x = 0.28;
    envGroup.add(housing);

    const emitter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.42), materials.glowWarmLamp);
    emitter.position.set(fx, 5.28, trussZ + 0.42);
    emitter.rotation.x = 0.28;
    envGroup.add(emitter);

    const halo = new THREE.Sprite(materials.haloWarm);
    halo.scale.set(3.2, 2.1, 1);
    halo.position.set(fx, 5.22, trussZ + 0.56);
    envGroup.add(halo);

    // Volumetric descending light shaft (crossed subtle angled plane facing the camera smoothly)
    const shaft = new THREE.Mesh(shaftGeo, materials.volumetricShaft);
    shaft.position.set(fx, 2.35, trussZ + 1.55);
    shaft.rotation.x = -0.3;
    shaft.renderOrder = 3;
    shaft.userData.noShadow = true;
    envGroup.add(shaft);
  }

  // ── DETAILED DIAGNOSTIC SERVER CONSOLES & FLOOR POWER CABLE CONDUITS ──
  const consoleSpecs = [
    { x: -11.4, z: -halfD - 2.35, ry: 0, w: 3.3, h: 2.35, d: 1.55, accent: materials.glowEmerald },
    { x: -6.2, z: -halfD - 2.3, ry: 0, w: 2.5, h: 1.85, d: 1.45, accent: materials.glowCyan },
    { x: 0.4, z: -halfD - 2.4, ry: 0, w: 3.1, h: 2.2, d: 1.5, accent: materials.glowAmber },
    { x: 9.8, z: -halfD - 2.35, ry: 0, w: 3.5, h: 2.45, d: 1.6, accent: materials.glowAmber },
    { x: 14.3, z: -halfD - 2.2, ry: 0, w: 2.2, h: 1.75, d: 1.45, accent: materials.glowEmerald },
    { x: -halfW - 2.45, z: -4.2, ry: Math.PI / 2, w: 3.1, h: 2.05, d: 1.55, accent: materials.glowEmerald },
    { x: -halfW - 2.35, z: 3.4, ry: Math.PI / 2, w: 2.5, h: 1.65, d: 1.45, accent: materials.glowCyan },
    { x: halfW + 2.45, z: -3.6, ry: -Math.PI / 2, w: 3.1, h: 2.1, d: 1.55, accent: materials.glowAmber },
    { x: halfW + 2.35, z: 3.9, ry: -Math.PI / 2, w: 2.4, h: 1.65, d: 1.45, accent: materials.glowEmerald },
  ];
  for (const c of consoleSpecs) {
    envGroup.add(createDiagnosticConsole(assets, c.x, c.z, c.ry, c.w, c.h, c.d, c.accent));
  }

  // Heavy industrial floor power cable trays linking consoles to perimeter walls
  const trayGeo = new RoundedBoxGeometry(0.46, 0.14, 1.9, 2, 0.03);
  for (const tx of [-11.4, -6.2, 0.4, 9.8]) {
    const tray = new THREE.Mesh(trayGeo, materials.hazardStrip);
    tray.position.set(tx, 0.05, -halfD - 1.15);
    envGroup.add(tray);
  }

  // East & West structural bay side I-beam columns + grounded industrial cargo supply crates
  const sideColGeo = new RoundedBoxGeometry(0.92, 5.2, 0.92, 2, 0.06);
  const crateGeo = new RoundedBoxGeometry(1.5, 1.05, 1.8, 2, 0.06);
  const sideCableGeo = new RoundedBoxGeometry(1.85, 0.14, 0.44, 2, 0.03);
  for (const side of [-1, 1]) {
    const sx = side * (halfW + 4.35);
    for (const sz of [-7.0, 0.0, 7.0]) {
      const col = new THREE.Mesh(sideColGeo, materials.darkAlloy);
      col.position.set(sx, 2.6, sz);
      envGroup.add(col);
    }
    const crate = new THREE.Mesh(crateGeo, materials.matteSteel);
    crate.position.set(side * (halfW + 2.45), 0.525, 0.1);
    envGroup.add(crate);

    const crateTrim = new THREE.Mesh(new RoundedBoxGeometry(1.56, 0.16, 1.86, 2, 0.025), materials.hazardStrip);
    crateTrim.position.set(side * (halfW + 2.45), 1.06, 0.1);
    envGroup.add(crateTrim);

    for (const cz of [-4.2, 3.6]) {
      const tray = new THREE.Mesh(sideCableGeo, materials.hazardStrip);
      tray.position.set(side * (halfW + 1.15), 0.05, cz);
      envGroup.add(tray);
    }
  }

  markShadows(envGroup, true, true);
  arenaFloor.castShadow = false;
  surroundFloor.castShadow = false;
  backWall.castShadow = false;

  return {
    group: envGroup,
    hoistTrolley,
    dispose() {
      floorMat.map?.dispose();
      floorMat.dispose();
      surroundMat.dispose();
      gridMat.dispose();
    },
  };
}
