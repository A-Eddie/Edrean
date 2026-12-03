// Circuit Breaker — AAA 3D Three.js WebGL PBR Robotics Bay Renderer
// Features ACESFilmicToneMapping, RoomEnvironment IBL, 3-point + gantry lighting,
// GPU selective UnrealBloomPass (with direct Software-WebGL parity + fenceSync pacing),
// layered instanced plasma bolts, dynamic 3D muzzle flash, custom GLSL shockwave rings
// & holographic spawn columns, diegetic 3D enemy armor bars, and atmospheric bay dust motes.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WORLD_W, WORLD_H, MAX_PARTICLES } from './engine.js';
import {
  WORLD_SCALE,
  PLAY_W_3D,
  PLAY_D_3D,
  world2DTo3D,
  world3DTo2D,
  simAngleToYaw,
  computeAdaptiveCameraPose,
} from './coords3d.js';
import {
  createSharedAssets,
  createPlayerRoverModel,
  createSwarmerModel,
  createSniperModel,
  createChargerModel,
  createWardenModel,
  createPickupModel,
  createAimReticleModel,
  createArenaEnvironment,
} from './models3d.js';
import {
  createNairobiEnvironment,
  createCaptureZoneModel,
  createDestructibleTargetModel,
  createWarheadPickupModel,
} from './nairobi3d.js';
import { createSpawnBeamMaterial, createShockwaveRingMaterial } from './shaders3d.js';

const MAX_PROJECTILES_3D = 128;
const MAX_AFTERIMAGES = 6;
const MAX_SHOCKWAVES = 16;
const DUST_MOTE_COUNT = 96;

const WEAPON_HEX = {
  pulse: 0xe67e46,
  scatter: 0xf5b842,
  rail: 0x52d6aa,
};

function detectSoftwareWebGL(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    return /swiftshader|llvmpipe|software|mesa|microsoft basic render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function createGameRenderer3D(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });

  const gl = renderer.getContext();
  const isSoftwareGl = detectSoftwareWebGL(gl);

  const isCompactTouch =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) &&
    Math.min(window.innerWidth || 900, window.innerHeight || 540) <= 520;

  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompactTouch ? 1.65 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c121a);
  scene.fog = new THREE.FogExp2(0x0c121a, 0.013);

  // Neutral PBR IBL via RoomEnvironment on BOTH GPU and software WebGL so chamfered metals gleam
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  envScene.dispose();
  pmrem.dispose();

  // Perspective camera (far=240 accommodates the 126m Nairobi equatorial sky dome on portrait pull-back)
  const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.5, 240);
  camera.position.set(0, 20, 15);
  camera.lookAt(0, 0, 0);

  // ── GPU POST-PROCESSING PIPELINE (Selective UnrealBloomPass + OutputPass; bypassed on Software WebGL) ──
  let composer = null;
  let bloomPass = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(900, 540), 0.36, 0.36, 0.88);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  // ── CINEMATIC 3-POINT + OVERHEAD GANTRY LIGHTING RIG ──
  const hemiLight = new THREE.HemisphereLight(0x88bef2, 0x1a1613, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffebd0, 2.38);
  keyLight.position.set(16, 26, 14);
  keyLight.castShadow = !isSoftwareGl;
  const shadowRes = isCompactTouch ? 512 : 1024;
  keyLight.shadow.mapSize.set(shadowRes, shadowRes);
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 68;
  keyLight.shadow.camera.left = -21;
  keyLight.shadow.camera.right = 21;
  keyLight.shadow.camera.top = 15;
  keyLight.shadow.camera.bottom = -15;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  // Cool cyan-steel directional rim light carves specular silhouettes across every RoundedBoxGeometry bevel
  const rimLight = new THREE.DirectionalLight(0x6dbaff, 1.24);
  rimLight.position.set(-18, 12, -16);
  scene.add(rimLight);

  // Twin warm overhead gantry fill lights grounding north bay consoles & bridge crane
  const gantryLightL = new THREE.PointLight(0xffbd75, 2.2, 22, 1.7);
  gantryLightL.position.set(-8.5, 5.2, -PLAY_D_3D * 0.5 - 1.2);
  const gantryLightR = new THREE.PointLight(0xffbd75, 2.2, 22, 1.7);
  gantryLightR.position.set(8.5, 5.2, -PLAY_D_3D * 0.5 - 1.2);
  scene.add(gantryLightL, gantryLightR);

  // Dynamic accent light tracking the player rover & spiking sharply on weapon discharge
  const roverLight = new THREE.PointLight(0xe67e46, 2.4, 13, 1.65);
  roverLight.position.set(0, 1.85, 0);
  scene.add(roverLight);

  // ── SHARED ASSETS & DUAL THEATER ARCHITECTURE (ROBOTICS BAY + NAIROBI CITY) ──
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const assets = createSharedAssets(maxAniso);
  const arenaEnv = createArenaEnvironment(assets, maxAniso);
  scene.add(arenaEnv.group);

  const nairobiEnv = createNairobiEnvironment(assets, maxAniso);
  nairobiEnv.group.visible = false;
  scene.add(nairobiEnv.group);

  // ── NAIROBI WARRING TASK 3D STRUCTURES (Capture Zone & Destructible Siege Targets) ──
  const captureZoneModel = createCaptureZoneModel(assets);
  captureZoneModel.visible = false;
  scene.add(captureZoneModel);

  const taskTargetContainer = new THREE.Group();
  scene.add(taskTargetContainer);
  const activeTaskTargetMeshes = new Map();
  const seenTaskTargetIds = new Set();

  let currentMapId = 'bay';
  function applyTheaterEnvironment(mapId) {
    const nextMap = mapId === 'nairobi' ? 'nairobi' : 'bay';
    if (nextMap === currentMapId) return;
    currentMapId = nextMap;
    const isNairobi = nextMap === 'nairobi';
    arenaEnv.group.visible = !isNairobi;
    nairobiEnv.group.visible = isNairobi;

    if (isNairobi) {
      scene.background.setHex(0x28263c);
      scene.fog.color.setHex(0x362b42);
      scene.fog.density = 0.0064;
      hemiLight.color.setHex(0x9ec0f2);
      hemiLight.groundColor.setHex(0x5c3c2b);
      hemiLight.intensity = 1.04;
      keyLight.color.setHex(0xffcb8c);
      keyLight.intensity = 2.85;
      keyLight.position.set(20, 21, 14);
      rimLight.color.setHex(0xffa76c);
      rimLight.intensity = 1.32;
      rimLight.position.set(-22, 14, -22);
      gantryLightL.color.setHex(0xffbe6b);
      gantryLightL.intensity = 1.75;
      gantryLightR.color.setHex(0xffbe6b);
      gantryLightR.intensity = 1.75;
      dustMat.color.setHex(0xffd29a);
      dustMat.opacity = 0.26;
    } else {
      scene.background.setHex(0x0c121a);
      scene.fog.color.setHex(0x0c121a);
      scene.fog.density = 0.013;
      hemiLight.color.setHex(0x88bef2);
      hemiLight.groundColor.setHex(0x1a1613);
      hemiLight.intensity = 0.72;
      keyLight.color.setHex(0xffebd0);
      keyLight.intensity = 2.38;
      keyLight.position.set(16, 26, 14);
      rimLight.color.setHex(0x6dbaff);
      rimLight.intensity = 1.24;
      rimLight.position.set(-18, 12, -16);
      gantryLightL.color.setHex(0xffbd75);
      gantryLightL.intensity = 2.2;
      gantryLightR.color.setHex(0xffbd75);
      gantryLightR.intensity = 2.2;
      dustMat.color.setHex(0xffddb0);
      dustMat.opacity = 0.42;
    }
  }

  // ── PLAYER ROVER + DYNAMIC 3D MUZZLE FLASH STARBURST + DASH AFTERIMAGES ──
  const roverModel = createPlayerRoverModel(assets);
  scene.add(roverModel);

  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(1.06, 0, 0);
  muzzleFlashGroup.visible = false;
  const muzzleCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const muzzleCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), muzzleCoreMat);
  muzzleCore.scale.set(2.1, 0.75, 0.75);
  const muzzleSpriteMat = new THREE.SpriteMaterial({
    map: assets.textures.radialGlowTex,
    color: 0xffb366,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const muzzleSprite = new THREE.Sprite(muzzleSpriteMat);
  muzzleSprite.scale.set(1.25, 1.25, 1);
  muzzleFlashGroup.add(muzzleCore, muzzleSprite);
  roverModel.userData.barrelGroup.add(muzzleFlashGroup);

  const afterimageGroup = new THREE.Group();
  scene.add(afterimageGroup);
  const afterimagePool = [];
  const afterimageGeo = new THREE.CapsuleGeometry(0.32, 0.9, 4, 8);
  afterimageGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < MAX_AFTERIMAGES; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38d4a4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const ghost = new THREE.Mesh(afterimageGeo, mat);
    ghost.visible = false;
    afterimageGroup.add(ghost);
    afterimagePool.push(ghost);
  }

  // 3D Floor Aim Reticle
  const aimReticle = createAimReticleModel();
  aimReticle.visible = false;
  scene.add(aimReticle);

  // ── POOLED 3D EXPANDING GROUND SHOCKWAVE RINGS (Custom GLSL) ──
  const shockwaveGroup = new THREE.Group();
  scene.add(shockwaveGroup);
  const shockwaveGeo = new THREE.PlaneGeometry(1, 1);
  shockwaveGeo.rotateX(-Math.PI / 2);
  const shockwavePool = [];
  for (let i = 0; i < MAX_SHOCKWAVES; i++) {
    const mat = createShockwaveRingMaterial();
    const mesh = new THREE.Mesh(shockwaveGeo, mat);
    mesh.position.y = 0.065;
    mesh.visible = false;
    mesh.renderOrder = 4;
    shockwaveGroup.add(mesh);
    shockwavePool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      duration: 0.36,
      maxRadius: 3.0,
    });
  }

  function spawnShockwave(x3d, z3d, hexColor, maxRadius = 3.2, duration = 0.36) {
    let slot = shockwavePool.find((s) => !s.active);
    if (!slot) {
      slot = shockwavePool.reduce((oldest, s) => (s.age > oldest.age ? s : oldest), shockwavePool[0]);
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.maxRadius = maxRadius;
    slot.mat.uniforms.uColor.value.setHex(hexColor);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.position.set(x3d, 0.065, z3d);
    slot.mesh.scale.set(maxRadius * 2, 1, maxRadius * 2);
    slot.mesh.visible = true;
  }

  // ── ATMOSPHERIC FLOATING BAY DUST MOTES (Drifting Through Overhead Light Shafts) ──
  const dustPositions = new Float32Array(DUST_MOTE_COUNT * 3);
  const dustSeeds = new Float32Array(DUST_MOTE_COUNT * 2);
  for (let i = 0; i < DUST_MOTE_COUNT; i++) {
    dustPositions[i * 3] = (((i * 73) % 100) / 100 - 0.5) * (PLAY_W_3D + 6);
    dustPositions[i * 3 + 1] = 0.6 + (((i * 37) % 100) / 100) * 5.2;
    dustPositions[i * 3 + 2] = (((i * 131) % 100) / 100 - 0.5) * (PLAY_D_3D + 5);
    dustSeeds[i * 2] = 0.25 + ((i * 19) % 10) * 0.04;
    dustSeeds[i * 2 + 1] = (i * 1.37) % (Math.PI * 2);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: assets.textures.radialGlowTex,
    color: 0xffddb0,
    size: 0.26,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  // ── POOLED ENEMIES & PICKUPS ──
  const enemyContainer = new THREE.Group();
  scene.add(enemyContainer);
  const activeEnemyMeshes = new Map();
  const recycledEnemies = { swarmer: [], sniper: [], charger: [], warden: [] };

  // Holographic spawn-in ring + vertical GLSL teleport beam attached to spawning enemies
  const spawnRingGeo = new THREE.RingGeometry(0.68, 0.94, 24);
  spawnRingGeo.rotateX(-Math.PI / 2);
  const spawnRingMat = new THREE.MeshBasicMaterial({
    color: 0xff5454,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spawnBeamGeo = new THREE.CylinderGeometry(0.82, 0.82, 4.2, 16, 1, true);
  spawnBeamGeo.translate(0, 2.1, 0);
  const spawnBeamMat = createSpawnBeamMaterial();
  assets.animatedShaders.push(spawnBeamMat);

  function buildEnemyByType(type) {
    let group;
    if (type === 'sniper') group = createSniperModel(assets);
    else if (type === 'charger') group = createChargerModel(assets);
    else if (type === 'warden') group = createWardenModel(assets);
    else group = createSwarmerModel(assets);

    const spawnRing = new THREE.Mesh(spawnRingGeo, spawnRingMat);
    spawnRing.position.y = 0.06;
    spawnRing.visible = false;
    spawnRing.renderOrder = 3;
    group.add(spawnRing);

    const spawnBeam = new THREE.Mesh(spawnBeamGeo, spawnBeamMat);
    spawnBeam.visible = false;
    spawnBeam.renderOrder = 4;
    group.add(spawnBeam);

    group.userData.spawnRing = spawnRing;
    group.userData.spawnBeam = spawnBeam;
    group.userData.wasDying = false;

    const flashTargets = [];
    group.traverse((child) => {
      if (
        child.isMesh &&
        !child.material?.transparent &&
        child !== spawnRing &&
        child !== spawnBeam
      ) {
        flashTargets.push({ mesh: child, originalMaterial: child.material });
      }
    });
    group.userData.flashTargets = flashTargets;
    return group;
  }

  function acquireEnemyMesh(key, type) {
    let entry = activeEnemyMeshes.get(key);
    if (entry && entry.type === type) return entry;
    if (entry) {
      enemyContainer.remove(entry.group);
      recycledEnemies[entry.type]?.push(entry.group);
    }
    const pool = recycledEnemies[type] || recycledEnemies.swarmer;
    const group = pool.length > 0 ? pool.pop() : buildEnemyByType(type);
    group.visible = true;
    group.userData.wasDying = false;
    enemyContainer.add(group);
    entry = { group, type };
    activeEnemyMeshes.set(key, entry);
    return entry;
  }

  const pickupContainer = new THREE.Group();
  scene.add(pickupContainer);
  const activePickupMeshes = new Map();
  const recycledPickups = { signal: [], repair: [], warhead: [] };

  function acquirePickupMesh(id, kind) {
    let entry = activePickupMeshes.get(id);
    if (entry && entry.kind === kind) return entry;
    if (entry) {
      pickupContainer.remove(entry.group);
      recycledPickups[entry.kind]?.push(entry.group);
    }
    const pool = recycledPickups[kind] || recycledPickups.signal;
    const group =
      pool.length > 0
        ? pool.pop()
        : kind === 'warhead'
        ? createWarheadPickupModel(assets)
        : createPickupModel(kind, assets);
    group.visible = true;
    pickupContainer.add(group);
    entry = { group, kind };
    activePickupMeshes.set(id, entry);
    return entry;
  }

  // ── LAYERED INSTANCED 3D PLASMA BOLTS (White-Hot Core + Additive Plasma Halo Sheath) ──
  const boltCoreGeo = new THREE.CapsuleGeometry(0.065, 0.56, 4, 8);
  boltCoreGeo.rotateZ(Math.PI / 2);
  const boltCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff8ee });
  const boltCoreInstanced = new THREE.InstancedMesh(boltCoreGeo, boltCoreMat, MAX_PROJECTILES_3D);
  boltCoreInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boltCoreInstanced.count = 0;
  boltCoreInstanced.frustumCulled = false;
  scene.add(boltCoreInstanced);

  const boltGlowGeo = new THREE.CapsuleGeometry(0.155, 0.78, 4, 8);
  boltGlowGeo.rotateZ(Math.PI / 2);
  const boltGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const boltGlowInstanced = new THREE.InstancedMesh(boltGlowGeo, boltGlowMat, MAX_PROJECTILES_3D);
  boltGlowInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boltGlowInstanced.count = 0;
  boltGlowInstanced.frustumCulled = false;
  boltGlowInstanced.renderOrder = 5;
  scene.add(boltGlowInstanced);

  // Instanced 3D Sparks / Debris Particles
  const particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particleInstanced = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
  particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleInstanced.count = 0;
  particleInstanced.frustumCulled = false;
  scene.add(particleInstanced);

  // Pre-warm GPU shader pipelines once to avoid first-frame stutter (skip on Software WebGL)
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Pre-allocated scratch math objects (NEVER allocate inside render loop)
  const scratchDummy = new THREE.Object3D();
  const scratchColor = new THREE.Color();
  const scratchCamGoal = new THREE.Vector3();
  const scratchLookGoal = new THREE.Vector3();
  const scratchNdc = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const rayHit = new THREE.Vector3();

  // Persistent camera & VFX state
  const camCurrentPos = new THREE.Vector3(-3.6, 10.6, 19.0);
  const camCurrentLook = new THREE.Vector3(-2.4, 0.9, -0.8);
  let camInitialized = false;
  let hasRendered = false;
  let lastRenderTime = 0;
  let lastPhase = 'title';
  let lastCamMapId = 'bay';
  let currentWidth = 900;
  let currentHeight = 540;
  let prevRoverYaw = 0;
  let prevDashTimer = 0;
  let prevHitFlash = 0;
  let prevRecoil = 0;
  let muzzleFlashTimer = 0;
  const seenEnemyKeys = new Set();
  const seenPickupIds = new Set();

  function renderFrame() {
    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function resize(width, height) {
    currentWidth = Math.max(1, Math.round(width));
    currentHeight = Math.max(1, Math.round(height));
    camera.aspect = currentWidth / currentHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(currentWidth, currentHeight, false);
    if (composer) {
      composer.setSize(currentWidth, currentHeight);
      if (bloomPass) {
        bloomPass.setSize(currentWidth, currentHeight);
      }
    }
    if (hasRendered) {
      renderFrame();
    }
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
    }
    scratchNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    scratchNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(scratchNdc, camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, rayHit);
    if (!hit) {
      return { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
    }
    return world3DTo2D(hit.x, hit.z);
  }

  function applyFlash(flashTargets, isFlashing) {
    for (let i = 0; i < flashTargets.length; i++) {
      const item = flashTargets[i];
      item.mesh.material = isFlashing ? assets.materials.hitFlash : item.originalMaterial;
    }
  }

  function updateRover(state, dt) {
    const p = state.player;
    const pos = world2DTo3D(p.x, p.y, 0);
    roverModel.position.set(pos.x, 0, pos.z);

    const speed = Math.hypot(p.vx, p.vy);
    const desiredBodyAngle = speed > 18 ? Math.atan2(p.vy, p.vx) : p.aimAngle;
    const targetBodyYaw = simAngleToYaw(desiredBodyAngle);
    let deltaYaw = targetBodyYaw - prevRoverYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    prevRoverYaw += deltaYaw * (1 - Math.exp(-10 * dt));

    const {
      body,
      turret,
      barrelGroup,
      wheels,
      thrusterFlames,
      antennaPivot,
      weaponAccentMat,
      thrusterGlowMat,
      thrusterFlameMat,
    } = roverModel.userData;

    body.rotation.y = prevRoverYaw;
    body.rotation.z = p.dashTimer > 0 ? -0.15 : Math.min(0.05, speed * 0.00018) * -1;

    // Spin wheels proportionally to distance traveled
    const wheelSpin = p.distanceTraveled * WORLD_SCALE * 3.8;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].rotation.z = -wheelSpin;
    }

    // Subtle mechanical whip antenna sway responding to speed & hover hum
    if (antennaPivot) {
      antennaPivot.rotation.z = Math.sin(state.time * 7.5) * 0.06 - Math.min(0.24, speed * 0.0007);
      antennaPivot.rotation.x = Math.cos(state.time * 5.2) * 0.05;
    }

    // Turret aims crisply at aimAngle + barrel kickback recoil
    turret.rotation.y = simAngleToYaw(p.aimAngle);
    const recoil = p.recoilOffset || 0;
    barrelGroup.position.x = 0.42 - recoil * 0.032;

    // Trigger dynamic 3D muzzle flash starburst on recoil spike
    if (recoil > prevRecoil + 0.8) {
      muzzleFlashTimer = 0.065;
    }
    prevRecoil = recoil;
    if (muzzleFlashTimer > 0) {
      muzzleFlashTimer = Math.max(0, muzzleFlashTimer - dt);
      const frac = muzzleFlashTimer / 0.065;
      muzzleFlashGroup.visible = true;
      muzzleFlashGroup.rotation.x = state.time * 42;
      const wHex = WEAPON_HEX[p.weaponId] || WEAPON_HEX.pulse;
      muzzleSpriteMat.color.setHex(wHex);
      muzzleSpriteMat.opacity = frac * 0.95;
      muzzleCoreMat.opacity = frac;
      const sc = 0.65 + frac * 0.75;
      muzzleFlashGroup.scale.set(sc, sc, sc);
    } else {
      muzzleFlashGroup.visible = false;
    }

    // Trigger ground shockwaves on dash start & player hit
    if (state.phase === 'playing') {
      if (p.dashTimer > prevDashTimer + 0.05) {
        spawnShockwave(pos.x, pos.z, 0x52d6aa, 2.75, 0.34);
      }
      if (p.hitFlashTimer > prevHitFlash + 0.05) {
        spawnShockwave(pos.x, pos.z, 0xff4b4b, 3.2, 0.38);
      }
    }
    prevDashTimer = p.dashTimer || 0;
    prevHitFlash = p.hitFlashTimer || 0;

    // Squash & stretch juice from engine (with 1.18x heroic silhouette presence)
    const heroScale = 1.18;
    roverModel.scale.set(
      (p.scaleX || 1) * heroScale,
      (1 / Math.max(0.75, Math.sqrt((p.scaleX || 1) * (p.scaleY || 1)))) * heroScale,
      (p.scaleY || 1) * heroScale
    );

    const wHex = WEAPON_HEX[p.weaponId] || WEAPON_HEX.pulse;
    weaponAccentMat.color.setHex(wHex);
    weaponAccentMat.emissive.setHex(wHex);
    weaponAccentMat.emissiveIntensity = p.hitFlashTimer > 0 ? 4.4 : muzzleFlashTimer > 0 ? 3.8 : 2.3;

    // Thruster glow & custom GLSL soft feathered plasma plumes respond dynamically to speed & dash
    const flameLen =
      p.dashTimer > 0
        ? 1.9
        : speed > 24
        ? 0.96 + Math.sin(state.time * 36) * 0.14
        : 0.44 + Math.sin(state.time * 24) * 0.08;
    thrusterGlowMat.emissiveIntensity = p.dashTimer > 0 ? 4.8 : speed > 24 ? 2.6 : 1.5;
    if (thrusterFlameMat.uniforms) {
      thrusterFlameMat.uniforms.uOuterColor.value.setHex(p.dashTimer > 0 ? 0x26d9a2 : 0x1ea4e6);
      thrusterFlameMat.uniforms.uCoreColor.value.setHex(p.dashTimer > 0 ? 0xbefee8 : 0xb4f7ff);
      thrusterFlameMat.uniforms.uIntensity.value = p.dashTimer > 0 ? 1.0 : speed > 24 ? 0.8 : 0.48;
    }
    for (let i = 0; i < thrusterFlames.length; i++) {
      thrusterFlames[i].scale.set(flameLen, 0.85 + flameLen * 0.1, 0.85 + flameLen * 0.1);
    }

    // Dynamic rover accent point light
    roverLight.position.set(pos.x, 1.9, pos.z);
    roverLight.color.setHex(p.hitFlashTimer > 0 ? 0xff4444 : wHex);
    roverLight.intensity = muzzleFlashTimer > 0 ? 5.2 : p.dashTimer > 0 ? 4.2 : 2.4;

    // Dash afterimages (sleek translucent emerald hologram capsules)
    const ghosts = p.afterimages || [];
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      const ghost = afterimagePool[i];
      if (i < ghosts.length) {
        const g = ghosts[i];
        const gp = world2DTo3D(g.x, g.y, 0.48);
        ghost.visible = true;
        ghost.position.set(gp.x, gp.y, gp.z);
        ghost.rotation.y = simAngleToYaw(g.angle);
        ghost.material.opacity = Math.max(0, Math.min(0.32, g.alpha * 0.45));
      } else {
        ghost.visible = false;
      }
    }
  }

  function updateEnemies(state) {
    seenEnemyKeys.clear();
    const t = state.time;

    if (state.phase === 'title') {
      const ambient = state.ambientDrones || [];
      for (let i = 0; i < ambient.length; i++) {
        const d = ambient[i];
        const key = `ambient_${i}`;
        seenEnemyKeys.add(key);
        const entry = acquireEnemyMesh(key, d.type);
        const group = entry.group;
        const pos = world2DTo3D(d.x, d.y, 0);
        group.position.set(pos.x, 0, pos.z);
        group.rotation.set(0, simAngleToYaw(d.facing), 0);
        group.scale.set(1.16, 1.16, 1.16);

        const {
          hoverGroup,
          baseHoverY,
          rotorRing,
          radarSpire,
          thrusterFlames,
          laserSight,
          chargeLane,
          spawnRing,
          spawnBeam,
          healthBar,
          flashTargets,
        } = group.userData;
        if (hoverGroup) hoverGroup.position.y = baseHoverY + Math.sin(t * 2.8 + i * 1.4) * 0.1;
        if (rotorRing) rotorRing.rotation.y = t * 14 + i;
        if (radarSpire) radarSpire.rotation.y = t * 2.2 + i;
        if (thrusterFlames) {
          for (let f = 0; f < thrusterFlames.length; f++) {
            thrusterFlames[f].scale.set(0.7 + Math.sin(t * 24 + f) * 0.12, 1, 1);
          }
        }
        if (laserSight) laserSight.visible = false;
        if (chargeLane) chargeLane.visible = false;
        if (spawnRing) spawnRing.visible = false;
        if (spawnBeam) spawnBeam.visible = false;
        if (healthBar) healthBar.visible = false;
        if (flashTargets) applyFlash(flashTargets, false);
      }
    } else {
      const enemies = state.enemies || [];
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        const key = `e_${e.id}`;
        seenEnemyKeys.add(key);
        const entry = acquireEnemyMesh(key, e.type);
        const group = entry.group;
        const pos = world2DTo3D(e.x, e.y, 0);
        group.position.set(pos.x, 0, pos.z);
        group.rotation.y = simAngleToYaw(e.facing);

        const {
          hoverGroup,
          baseHoverY,
          rotorRing,
          radarSpire,
          thrusterFlames,
          laserSight,
          laserMat,
          chargeLane,
          spawnRing,
          spawnBeam,
          healthBar,
          flashTargets,
        } = group.userData;

        if (rotorRing) rotorRing.rotation.y = t * 18 + e.id;
        if (radarSpire) radarSpire.rotation.y = t * 2.6 + e.id;

        if (e.state === 'dying') {
          if (!group.userData.wasDying) {
            group.userData.wasDying = true;
            const ringHex = e.type === 'warden' ? 0x52d6aa : e.type === 'charger' ? 0xf5b842 : 0xe67e46;
            const ringRad = e.type === 'warden' ? 4.1 : e.type === 'charger' ? 3.5 : 2.75;
            spawnShockwave(pos.x, pos.z, ringHex, ringRad, 0.38);
          }
          const progress = Math.max(0, Math.min(1, e.dyingTimer / 0.32));
          group.scale.setScalar(Math.max(0.05, progress));
          group.rotation.x = (1 - progress) * 1.1;
          if (hoverGroup) hoverGroup.position.y = baseHoverY * progress;
          if (laserSight) laserSight.visible = false;
          if (chargeLane) chargeLane.visible = false;
          if (spawnRing) spawnRing.visible = false;
          if (spawnBeam) spawnBeam.visible = false;
          if (healthBar) healthBar.visible = false;
          if (flashTargets) applyFlash(flashTargets, true);
        } else if (e.spawnTimer > 0) {
          const prog = 1 - Math.min(1, e.spawnTimer / 0.55);
          group.rotation.x = 0;
          group.scale.setScalar(Math.max(0.18, prog));
          if (hoverGroup) hoverGroup.position.y = baseHoverY + (1 - prog) * 1.9;
          if (spawnRing) {
            spawnRing.visible = true;
            const ringScale = 0.65 + (1 - prog) * 1.35;
            spawnRing.scale.set(ringScale, ringScale, 1);
          }
          if (spawnBeam) {
            spawnBeam.visible = true;
            const beamScale = Math.max(0.25, 1.15 - prog * 0.75);
            spawnBeam.scale.set(beamScale, 1, beamScale);
          }
          if (laserSight) laserSight.visible = false;
          if (chargeLane) chargeLane.visible = false;
          if (healthBar) healthBar.visible = false;
          if (flashTargets) applyFlash(flashTargets, false);
        } else {
          const isCharging = e.type === 'charger' && e.state === 'attack';
          group.rotation.x = isCharging ? 0.16 : 0;
          group.scale.set((e.scaleX || 1) * 1.16, 1.16, (e.scaleY || 1) * 1.16);
          if (hoverGroup) {
            hoverGroup.position.y = baseHoverY + Math.sin(t * 4.2 + e.id * 1.7) * 0.085;
          }
          if (thrusterFlames) {
            const fl = isCharging ? 1.95 : e.state === 'telegraph' ? 1.35 : 0.72;
            for (let f = 0; f < thrusterFlames.length; f++) {
              thrusterFlames[f].scale.set(fl + Math.sin(t * 32 + f) * 0.15, 1, 1);
            }
          }
          if (spawnRing) spawnRing.visible = false;
          if (spawnBeam) spawnBeam.visible = false;

          if (laserSight) {
            const telegraphing = e.state === 'telegraph';
            laserSight.visible = telegraphing;
            if (telegraphing && laserMat) {
              laserMat.opacity = 0.48 + 0.46 * Math.abs(Math.sin(t * 28));
            }
          }

          if (chargeLane) {
            chargeLane.visible = e.state === 'telegraph';
          }

          // Floating 3D Diegetic Armor Health Bar (shown only when damaged on multi-HP enemies)
          if (healthBar) {
            const damaged = e.maxHp > 1 && e.hp > 0 && e.hp < e.maxHp;
            healthBar.visible = damaged;
            if (damaged) {
              const frac = Math.max(0.05, Math.min(1, e.hp / e.maxHp));
              const { fill, fillMat } = healthBar.userData;
              fill.scale.x = frac;
              fillMat.color.setHex(frac > 0.55 ? 0x52d6aa : frac > 0.28 ? 0xf5b842 : 0xff5252);
              // Keep bar cleanly billboarded facing the camera
              healthBar.quaternion.copy(camera.quaternion);
              healthBar.rotation.y -= group.rotation.y;
            }
          }

          if (flashTargets) {
            applyFlash(flashTargets, e.hitFlashTimer > 0);
          }
        }
      }
    }

    for (const [key, entry] of activeEnemyMeshes.entries()) {
      if (!seenEnemyKeys.has(key)) {
        enemyContainer.remove(entry.group);
        entry.group.visible = false;
        recycledEnemies[entry.type]?.push(entry.group);
        activeEnemyMeshes.delete(key);
      }
    }
  }

  function updatePickups(state) {
    seenPickupIds.clear();
    const pickups = state.pickups || [];
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      seenPickupIds.add(pk.id);
      const entry = acquirePickupMesh(pk.id, pk.kind);
      const pos = world2DTo3D(pk.x, pk.y, 0);
      entry.group.position.set(pos.x, 0, pos.z);
      const spinGroup = entry.group.userData.spinGroup;
      if (spinGroup) {
        spinGroup.rotation.y = state.time * 2.8 + pk.pulse;
        spinGroup.position.y = 0.72 + Math.sin(pk.pulse) * 0.14;
      }
      entry.group.visible = pk.life > 2.5 || Math.floor(pk.life * 10) % 2 === 0;
    }

    for (const [id, entry] of activePickupMeshes.entries()) {
      if (!seenPickupIds.has(id)) {
        pickupContainer.remove(entry.group);
        entry.group.visible = false;
        recycledPickups[entry.kind]?.push(entry.group);
        activePickupMeshes.delete(id);
      }
    }
  }

  function updateNairobiTasks(state) {
    const t = state.time || 0;
    const task = state.phase !== 'title' && state.mapId === 'nairobi' ? state.activeTask : null;

    // 1. Capture Zone Beacon (OP 01: Secure KICC Relay)
    if (task && task.kind === 'capture' && task.zone && !task.completed) {
      const z = task.zone;
      const pos = world2DTo3D(z.x, z.y, 0);
      captureZoneModel.visible = true;
      captureZoneModel.position.set(pos.x, 0, pos.z);

      const radius3d = Math.max(1.2, z.radius * WORLD_SCALE);
      const { zoneRings, outerMat, fillDisc, fillMat, orb, orbMat, rotor } = captureZoneModel.userData;
      zoneRings.scale.set(radius3d, 1, radius3d);

      const frac = Math.max(0.05, Math.min(1, task.progress / Math.max(0.01, task.goal)));
      fillDisc.scale.setScalar(0.08 + frac * 0.92);

      const zoneHex = z.contested ? 0xff6b4a : z.playerInside ? 0x38d4a4 : 0xf5b842;
      outerMat.color.setHex(zoneHex);
      outerMat.opacity = 0.72 + Math.sin(t * 5.2) * 0.16;
      fillMat.color.setHex(z.contested ? 0xff7c54 : 0x38d4a4);
      fillMat.opacity = z.playerInside ? 0.32 : 0.16;

      orb.rotation.y = t * 2.6;
      orb.position.y = 1.72 + Math.sin(t * 3.4) * 0.1;
      orbMat.color.setHex(zoneHex);
      orbMat.emissive.setHex(zoneHex);
      rotor.rotation.y = -t * 1.9;
      rotor.rotation.x = Math.PI / 3 + Math.sin(t * 2) * 0.2;
    } else {
      captureZoneModel.visible = false;
    }

    // 2. Destructible Siege Targets (Jammer Towers, Siege Turrets, Command Citadels)
    seenTaskTargetIds.clear();
    if (task && task.kind === 'destroy' && task.targets?.length) {
      for (let i = 0; i < task.targets.length; i++) {
        const tgt = task.targets[i];
        if (tgt.destroyed) continue;
        seenTaskTargetIds.add(tgt.id);

        let entry = activeTaskTargetMeshes.get(tgt.id);
        if (!entry || entry.kind !== tgt.kind) {
          if (entry) {
            taskTargetContainer.remove(entry.group);
          }
          const group = createDestructibleTargetModel(tgt.kind, assets);
          taskTargetContainer.add(group);
          entry = { group, kind: tgt.kind, x: tgt.x, y: tgt.y };
          activeTaskTargetMeshes.set(tgt.id, entry);
        }

        const group = entry.group;
        const pos = world2DTo3D(tgt.x, tgt.y, 0);
        group.position.set(pos.x, 0, pos.z);
        entry.x = pos.x;
        entry.z = pos.z;

        const { spinner, turretHead, laserSight, laserMat, healthBar, flashTargets } = group.userData;
        if (spinner) {
          spinner.rotation.y = t * 2.8 + i;
        }
        if (turretHead) {
          turretHead.rotation.y = simAngleToYaw(tgt.aimAngle || 0);
        }
        if (laserSight) {
          const telegraphing = tgt.telegraphTimer > 0;
          laserSight.visible = telegraphing;
          if (telegraphing && laserMat) {
            laserMat.opacity = 0.5 + 0.45 * Math.abs(Math.sin(t * 28));
          }
        }
        if (healthBar) {
          healthBar.visible = true;
          const frac = Math.max(0.04, Math.min(1, tgt.hp / Math.max(1, tgt.maxHp)));
          const { fill, fillMat } = healthBar.userData;
          fill.scale.x = frac;
          fillMat.color.setHex(frac > 0.55 ? 0xf5b842 : frac > 0.25 ? 0xe67e46 : 0xff4d4d);
          healthBar.quaternion.copy(camera.quaternion);
        }
        if (flashTargets) {
          applyFlash(flashTargets, tgt.hitFlashTimer > 0);
        }
      }
    }

    for (const [id, entry] of activeTaskTargetMeshes.entries()) {
      if (!seenTaskTargetIds.has(id)) {
        if (state.phase === 'playing' && entry.x !== undefined && entry.z !== undefined) {
          spawnShockwave(entry.x, entry.z, 0xf5b842, 4.4, 0.45);
        }
        taskTargetContainer.remove(entry.group);
        activeTaskTargetMeshes.delete(id);
      }
    }
  }

  function updateProjectiles(state) {
    let idx = 0;
    const pBullets = state.projectiles || [];
    for (let i = 0; i < pBullets.length && idx < MAX_PROJECTILES_3D; i++) {
      const b = pBullets[i];
      const pos = world2DTo3D(b.x, b.y, 0.76);
      scratchDummy.position.set(pos.x, pos.y, pos.z);
      scratchDummy.rotation.set(0, simAngleToYaw(b.angle), 0);
      if (b.weaponId === 'rail') {
        scratchDummy.scale.set(3.6, 1.35, 1.35);
      } else if (b.weaponId === 'scatter') {
        scratchDummy.scale.set(1.15, 1.15, 1.15);
      } else {
        scratchDummy.scale.set(1.42, 1.05, 1.05);
      }
      scratchDummy.updateMatrix();
      boltCoreInstanced.setMatrixAt(idx, scratchDummy.matrix);
      boltGlowInstanced.setMatrixAt(idx, scratchDummy.matrix);
      scratchColor.set(b.color || '#E67E46');
      boltGlowInstanced.setColorAt(idx, scratchColor);
      idx++;
    }

    const eBullets = state.enemyProjectiles || [];
    for (let i = 0; i < eBullets.length && idx < MAX_PROJECTILES_3D; i++) {
      const ep = eBullets[i];
      const pos = world2DTo3D(ep.x, ep.y, 0.78);
      scratchDummy.position.set(pos.x, pos.y, pos.z);
      scratchDummy.rotation.set(0, simAngleToYaw(ep.angle), 0);
      scratchDummy.scale.set(1.75, 1.3, 1.3);
      scratchDummy.updateMatrix();
      boltCoreInstanced.setMatrixAt(idx, scratchDummy.matrix);
      boltGlowInstanced.setMatrixAt(idx, scratchDummy.matrix);
      scratchColor.set(ep.color || '#FF4D4D');
      boltGlowInstanced.setColorAt(idx, scratchColor);
      idx++;
    }

    boltCoreInstanced.count = idx;
    boltGlowInstanced.count = idx;
    boltCoreInstanced.instanceMatrix.needsUpdate = true;
    boltGlowInstanced.instanceMatrix.needsUpdate = true;
    if (boltGlowInstanced.instanceColor) {
      boltGlowInstanced.instanceColor.needsUpdate = true;
    }
  }

  function updateParticles(state) {
    let idx = 0;
    const pool = state.particles || [];
    for (let i = 0; i < pool.length && idx < MAX_PARTICLES; i++) {
      const pt = pool[i];
      if (!pt.active) continue;
      const frac = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 0.35)));
      const pos = world2DTo3D(pt.x, pt.y, 0.25 + Math.sin(frac * Math.PI) * 1.15);
      scratchDummy.position.set(pos.x, pos.y, pos.z);
      scratchDummy.rotation.set(frac * 5.5 + i, frac * 7.2, i * 0.5);
      const s = Math.max(0.2, (pt.size || 3) * 0.24 * frac);
      scratchDummy.scale.set(pt.shape === 'spark' ? s * 2.25 : s, s * 0.85, s * 0.85);
      scratchDummy.updateMatrix();
      particleInstanced.setMatrixAt(idx, scratchDummy.matrix);
      scratchColor.set(pt.color || '#F4EFE9');
      particleInstanced.setColorAt(idx, scratchColor);
      idx++;
    }
    particleInstanced.count = idx;
    particleInstanced.instanceMatrix.needsUpdate = true;
    if (particleInstanced.instanceColor) {
      particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  function updateEffects(state, dt) {
    const t = state.time || 0;

    // Tick all custom GLSL shader time uniforms (Warden hex shield, volumetric shafts, charge lane, spawn beam)
    for (let i = 0; i < assets.animatedShaders.length; i++) {
      const sh = assets.animatedShaders[i];
      if (sh.uniforms?.uTime) {
        sh.uniforms.uTime.value = t;
      }
    }

    // Subtle slow bridge crane hoist trolley patrol along the north overhead rail (Bay)
    if (arenaEnv.hoistTrolley && currentMapId === 'bay') {
      arenaEnv.hoistTrolley.position.x = Math.sin(t * 0.14) * 7.2;
    }

    // Elevated Nairobi Expressway commuter traffic, waving Kenyan flags & skyline aviation strobes
    if (currentMapId === 'nairobi') {
      if (nairobiEnv.movingTraffic) {
        for (let i = 0; i < nairobiEnv.movingTraffic.length; i++) {
          const car = nairobiEnv.movingTraffic[i];
          car.position.x += car.userData.dir * car.userData.speed * dt;
          if (car.position.x > 38) car.position.x = -38;
          if (car.position.x < -38) car.position.x = 38;
        }
      }
      if (nairobiEnv.animatedFlags) {
        for (let i = 0; i < nairobiEnv.animatedFlags.length; i++) {
          const flag = nairobiEnv.animatedFlags[i];
          flag.rotation.y = (flag.userData.baseRotY || 0.25) + Math.sin(t * 2.6 + (flag.userData.phase || i)) * 0.22;
        }
      }
      if (nairobiEnv.pulsingBeacons) {
        for (let i = 0; i < nairobiEnv.pulsingBeacons.length; i++) {
          const b = nairobiEnv.pulsingBeacons[i];
          const pulse = 0.8 + 0.45 * Math.sin(t * 3.4 + i * 1.1);
          b.scale.setScalar(pulse);
        }
      }
    }

    // Update pooled 3D expanding ground shockwave rings
    for (let i = 0; i < shockwavePool.length; i++) {
      const s = shockwavePool[i];
      if (!s.active) continue;
      s.age += dt;
      const prog = s.age / s.duration;
      if (prog >= 1) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mat.uniforms.uProgress.value = prog;
      }
    }

    // Drift atmospheric bay dust motes gently through the overhead floodlight cones
    const posAttr = dustGeo.getAttribute('position');
    const arr = posAttr.array;
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      const speed = dustSeeds[i * 2];
      const phase = dustSeeds[i * 2 + 1];
      arr[i * 3 + 1] += speed * dt;
      arr[i * 3] += Math.sin(t * 0.6 + phase) * 0.16 * dt;
      if (arr[i * 3 + 1] > 5.8) {
        arr[i * 3 + 1] = 0.45;
      }
    }
    posAttr.needsUpdate = true;
  }

  function updateCamera(state, dt) {
    const aspect = camera.aspect || 1.6;
    const isNairobi = state.mapId === 'nairobi';
    const mapSwitched = lastCamMapId !== state.mapId;
    const pose = computeAdaptiveCameraPose(aspect, state.mapId, state.phase === 'title' ? 'title' : 'playing');

    if (state.phase === 'title') {
      const orbitAngle = state.time * 0.15;
      if (isNairobi) {
        scratchCamGoal.set(
          Math.sin(orbitAngle) * pose.orbitRadius + pose.baseX,
          pose.baseY,
          Math.cos(orbitAngle) * 2.2 + pose.baseZ
        );
        scratchLookGoal.set(pose.lookX, pose.lookY, pose.lookZ);
      } else {
        scratchCamGoal.set(
          Math.sin(orbitAngle) * pose.orbitRadius + pose.baseX,
          pose.baseY,
          Math.cos(orbitAngle) * pose.orbitRadius * 0.5 + pose.baseZ
        );
        scratchLookGoal.set(pose.lookX, pose.lookY, pose.lookZ);
      }

      if (!camInitialized || lastPhase !== 'title' || mapSwitched) {
        camCurrentPos.copy(scratchCamGoal);
        camCurrentLook.copy(scratchLookGoal);
        camInitialized = true;
      } else {
        const alpha = 1 - Math.exp(-3.5 * dt);
        camCurrentPos.lerp(scratchCamGoal, alpha);
        camCurrentLook.lerp(scratchLookGoal, alpha);
      }
      camera.fov += (pose.fov - camera.fov) * (1 - Math.exp(-6 * dt));
    } else {
      const pPos = world2DTo3D(state.player.x, state.player.y, 0);
      const followX = pPos.x * pose.followScaleX;
      const followZ = pPos.z * pose.followScaleZ;
      const shakeX = (state.shakeX || 0) * WORLD_SCALE * 1.45;
      const shakeZ = (state.shakeY || 0) * WORLD_SCALE * 1.45;

      scratchCamGoal.set(followX + shakeX, pose.height, followZ + pose.back + shakeZ);
      scratchLookGoal.set(followX * 0.9 + shakeX * 0.4, pose.lookY, followZ * 0.85 + pose.lookZOffset + shakeZ * 0.4);

      if (mapSwitched) {
        camCurrentPos.copy(scratchCamGoal);
        camCurrentLook.copy(scratchLookGoal);
      } else {
        const alpha = lastPhase === 'title' ? 1 - Math.exp(-9 * dt) : 1 - Math.exp(-8.5 * dt);
        camCurrentPos.lerp(scratchCamGoal, alpha);
        camCurrentLook.lerp(scratchLookGoal, alpha);
      }

      const targetFov = state.player.dashTimer > 0 ? pose.dashFov : pose.fov;
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-10 * dt));
    }

    lastPhase = state.phase;
    lastCamMapId = state.mapId;
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);
    camera.updateProjectionMatrix();
  }

  function updateAimReticle(state, input) {
    if (
      state.phase === 'playing' &&
      input?.pointerActive &&
      Number.isFinite(input.pointerX) &&
      Number.isFinite(input.pointerY)
    ) {
      const pos = world2DTo3D(input.pointerX, input.pointerY, 0);
      aimReticle.visible = true;
      aimReticle.position.set(pos.x, 0, pos.z);
      aimReticle.rotation.y = state.time * 2.4;
      const wHex = WEAPON_HEX[state.player.weaponId] || WEAPON_HEX.pulse;
      aimReticle.userData.ringMat.color.setHex(wHex);
    } else {
      aimReticle.visible = false;
    }
  }

  function render(state, input) {
    const now = performance.now();
    const dt = lastRenderTime ? Math.min(0.05, Math.max(0.001, (now - lastRenderTime) / 1000)) : 1 / 60;
    lastRenderTime = now;

    applyTheaterEnvironment(state.mapId);
    updateRover(state, dt);
    updateEnemies(state);
    updatePickups(state);
    updateNairobiTasks(state);
    updateProjectiles(state);
    updateParticles(state);
    updateEffects(state, dt);
    updateCamera(state, dt);
    updateAimReticle(state, input);

    renderFrame();
    hasRendered = true;
  }

  // Software-WebGL fenceSync pacing so headless Chromium never starves or stalls screenshots
  function afterDraw(cb) {
    if (!isSoftwareGl) {
      return requestAnimationFrame(cb);
    }
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
          setTimeout(poll, 4);
        } else {
          gl.deleteSync(sync);
          requestAnimationFrame(cb);
        }
      };
      setTimeout(poll, 0);
      return 0;
    }
    return setTimeout(() => requestAnimationFrame(cb), 16);
  }

  function dispose() {
    if (composer) composer.dispose();
    arenaEnv.dispose();
    nairobiEnv.dispose();
    assets.dispose();
    boltCoreGeo.dispose();
    boltCoreMat.dispose();
    boltGlowGeo.dispose();
    boltGlowMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    afterimageGeo.dispose();
    afterimagePool.forEach((g) => g.material.dispose());
    shockwaveGeo.dispose();
    shockwavePool.forEach((s) => s.mat.dispose());
    dustGeo.dispose();
    dustMat.dispose();
    muzzleCore.geometry.dispose();
    muzzleCoreMat.dispose();
    muzzleSpriteMat.dispose();
    spawnRingGeo.dispose();
    spawnRingMat.dispose();
    spawnBeamGeo.dispose();
    spawnBeamMat.dispose();
    envTarget.dispose();
    renderer.dispose();
  }

  return {
    render,
    resize,
    screenToWorld,
    afterDraw,
    isSoftwareGl,
    dispose,
  };
}
