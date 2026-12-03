// Circuit Breaker — Pure headless simulation engine & state machine
// Zero DOM, Canvas, or Web Audio dependencies so it runs deterministically in both browsers and Node tests.

import {
  MAPS,
  MAP_ORDER,
  NAIROBI_OPERATIONS,
  resolveMapId,
  getNairobiOperationSpec,
  createNairobiTaskState,
  formatTaskProgressLabel,
  getTaskFraction,
} from './nairobi-tasks.js';

export {
  MAPS,
  MAP_ORDER,
  NAIROBI_OPERATIONS,
  resolveMapId,
  getNairobiOperationSpec,
  formatTaskProgressLabel,
  getTaskFraction,
};

export const WORLD_W = 900;
export const WORLD_H = 540;
export const ARENA_PAD = 34;
export const MAX_PARTICLES = 240;
export const MAX_FLOATING_TEXTS = 32;
export const VICTORY_WAVE = 5;

export const DIFFICULTIES = {
  standard: {
    id: 'standard',
    label: 'Standard',
    maxHull: 5,
    enemySpeedMult: 1.0,
    spawnCountBonus: 0,
    tokenPool: 3,
    scoreMult: 1.0,
  },
  overclock: {
    id: 'overclock',
    label: 'Overclock',
    maxHull: 4,
    enemySpeedMult: 1.18,
    spawnCountBonus: 2,
    tokenPool: 4,
    scoreMult: 1.5,
  },
};

export const WEAPONS = {
  pulse: {
    id: 'pulse',
    key: '1',
    name: 'Pulse Bolt',
    role: 'Rapid Single-Target',
    cooldown: 0.16,
    energyCost: 0,
    speed: 640,
    damage: 1,
    radius: 5,
    pierce: 0,
    spreadCount: 1,
    spreadAngle: 0,
    recoil: 38,
    color: '#D67A4B',
  },
  scatter: {
    id: 'scatter',
    key: '2',
    name: 'Arc Scatter',
    role: '3-Bolt Swarm Sweep',
    cooldown: 0.34,
    energyCost: 14,
    speed: 560,
    damage: 1,
    radius: 5,
    pierce: 0,
    spreadCount: 3,
    spreadAngle: 0.28,
    recoil: 85,
    color: '#E9B44C',
  },
  rail: {
    id: 'rail',
    key: '3',
    name: 'Rail Piercer',
    role: 'Shield-Piercing Lance',
    cooldown: 0.46,
    energyCost: 26,
    speed: 860,
    damage: 3,
    radius: 6,
    pierce: 3,
    spreadCount: 1,
    spreadAngle: 0,
    recoil: 135,
    color: '#52C4A0',
  },
};

export const WEAPON_ORDER = ['pulse', 'scatter', 'rail'];

export const ENEMY_SPECS = {
  swarmer: {
    type: 'swarmer',
    radius: 15,
    hp: 2,
    speed: 122,
    score: 100,
    contactDamage: 1,
    color: '#D96B43',
  },
  sniper: {
    type: 'sniper',
    radius: 17,
    hp: 3,
    speed: 82,
    score: 180,
    contactDamage: 1,
    preferredMinDist: 230,
    preferredMaxDist: 330,
    telegraphDuration: 0.58,
    cooldownDuration: 1.9,
    projectileSpeed: 390,
    color: '#DF4F4F',
  },
  charger: {
    type: 'charger',
    radius: 19,
    hp: 4,
    speed: 74,
    chargeSpeed: 420,
    score: 220,
    contactDamage: 1,
    telegraphDuration: 0.65,
    chargeDuration: 0.55,
    recoverDuration: 0.85,
    color: '#E9B44C',
  },
  warden: {
    type: 'warden',
    radius: 22,
    hp: 6,
    speed: 62,
    score: 320,
    contactDamage: 1,
    shieldHalfAngle: 0.88, // ~50 deg half-cone frontal brass shield
    color: '#6E8BA8',
  },
};

// Deterministic PRNG helper (Mulberry32) so tests and demo runs can be seeded reproducibly
export function createRng(seed = 0x51a7c3) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function createParticlePool() {
  const pool = new Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 3,
      color: '#F4EFE9',
      shape: 'square', // 'square' | 'spark' | 'ring'
    };
  }
  return pool;
}

function createFloatingTextPool() {
  const pool = new Array(MAX_FLOATING_TEXTS);
  for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vy: -38,
      life: 0,
      maxLife: 0.75,
      text: '',
      color: '#F4EFE9',
    };
  }
  return pool;
}

export function spawnParticle(state, x, y, vx, vy, color, size = 3, maxLife = 0.35, shape = 'square') {
  const p = state.particles[state.particleCursor];
  state.particleCursor = (state.particleCursor + 1) % MAX_PARTICLES;
  p.active = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.color = color;
  p.size = size;
  p.life = maxLife;
  p.maxLife = maxLife;
  p.shape = shape;
}

export function spawnParticleBurst(state, x, y, count, color, speedMin, speedMax, size = 3.2, maxLife = 0.38, shape = 'square') {
  for (let i = 0; i < count; i++) {
    const angle = state.rng() * Math.PI * 2;
    const speed = speedMin + state.rng() * (speedMax - speedMin);
    spawnParticle(
      state,
      x,
      y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      color,
      size * (0.75 + state.rng() * 0.55),
      maxLife * (0.7 + state.rng() * 0.55),
      shape
    );
  }
}

export function spawnFloatingText(state, x, y, text, color = '#F4EFE9') {
  const ft = state.floatingTexts[state.floatingTextCursor];
  state.floatingTextCursor = (state.floatingTextCursor + 1) % MAX_FLOATING_TEXTS;
  ft.active = true;
  ft.x = x;
  ft.y = y;
  ft.vy = -42;
  ft.life = 0.78;
  ft.maxLife = 0.78;
  ft.text = text;
  ft.color = color;
}

function createAmbientDrones(rng) {
  const drones = [];
  const types = ['swarmer', 'sniper', 'charger', 'warden'];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    drones.push({
      type: types[i % types.length],
      orbitRadius: 150 + (i % 3) * 58,
      orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.28 + rng() * 0.16),
      angle,
      x: WORLD_W * 0.65 + Math.cos(angle) * 180,
      y: WORLD_H * 0.5 + Math.sin(angle) * 140,
      facing: angle + Math.PI / 2,
    });
  }
  return drones;
}

export function createGameState(options = {}) {
  const seed = options.seed ?? ((Date.now() ^ 0x9e3779b9) >>> 0);
  const difficulty = DIFFICULTIES[options.difficulty] ? options.difficulty : 'standard';
  const mapId = resolveMapId(options.mapId);
  const diffSpec = DIFFICULTIES[difficulty];
  const rng = createRng(seed);

  return {
    phase: 'title', // 'title' | 'playing' | 'paused' | 'defeat_beat' | 'gameover'
    outcome: null, // null | 'victory' | 'defeat'
    endless: false,
    difficulty,
    mapId,
    seed,
    rng,
    time: 0,
    runTime: 0,
    hitstop: 0,
    trauma: 0,
    shakeX: 0,
    shakeY: 0,
    defeatBeatTimer: 0,
    waveBannerTimer: 0,
    waveBannerText: '',
    nextEntityId: 1,

    score: 0,
    bestScore: Number(options.bestScore) || 0,
    bestWave: Number(options.bestWave) || 0,
    combo: 1,
    comboTimer: 0,
    kills: 0,
    nodesCollected: 0,
    tasksCompleted: 0,
    damageTaken: 0,

    wave: 1,
    waveActive: false,
    waveGraceTimer: 0,
    waveSpawnQueue: [],
    waveSpawnInterval: 0.75,
    waveSpawnTimer: 0,
    activeTask: null,

    player: {
      x: WORLD_W * 0.5,
      y: WORLD_H * 0.5,
      vx: 0,
      vy: 0,
      radius: 16,
      aimAngle: 0,
      hull: diffSpec.maxHull,
      maxHull: diffSpec.maxHull,
      energy: 100,
      maxEnergy: 100,
      weaponId: 'pulse',
      fireCooldown: 0,
      fireBuffer: 0,
      dashCooldown: 0,
      dashTimer: 0,
      dashBuffer: 0,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      hitFlashTimer: 0,
      recoilOffset: 0,
      scaleX: 1,
      scaleY: 1,
      distanceTraveled: 0,
      afterimages: [],
    },

    enemies: [],
    projectiles: [],
    enemyProjectiles: [],
    pickups: [],
    particles: createParticlePool(),
    particleCursor: 0,
    floatingTexts: createFloatingTextPool(),
    floatingTextCursor: 0,
    ambientDrones: createAmbientDrones(rng),

    activeAttackTokens: 0,
    endSnapshot: null,
  };
}

export function getWaveComposition(wave, difficulty = 'standard') {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.standard;
  const queue = [];

  if (wave === 1) {
    const swarmers = 5 + diff.spawnCountBonus;
    for (let i = 0; i < swarmers; i++) queue.push('swarmer');
    queue.push('sniper');
  } else if (wave === 2) {
    const swarmers = 5 + diff.spawnCountBonus;
    for (let i = 0; i < swarmers; i++) queue.push('swarmer');
    queue.push('sniper', 'sniper', 'charger');
  } else if (wave === 3) {
    const swarmers = 6 + diff.spawnCountBonus;
    for (let i = 0; i < swarmers; i++) queue.push('swarmer');
    queue.push('sniper', 'sniper', 'charger', 'charger', 'warden');
  } else if (wave === 4) {
    const swarmers = 7 + diff.spawnCountBonus;
    for (let i = 0; i < swarmers; i++) queue.push('swarmer');
    queue.push('sniper', 'sniper', 'sniper', 'charger', 'charger', 'warden', 'warden');
  } else {
    // Wave 5 & Endless scaling
    const extra = Math.max(0, wave - 5);
    const swarmers = 8 + diff.spawnCountBonus + extra * 2;
    const snipers = 3 + Math.floor(extra / 2);
    const chargers = 3 + Math.floor(extra / 2);
    const wardens = 2 + Math.floor((extra + 1) / 2);
    for (let i = 0; i < swarmers; i++) queue.push('swarmer');
    for (let i = 0; i < snipers; i++) queue.push('sniper');
    for (let i = 0; i < chargers; i++) queue.push('charger');
    for (let i = 0; i < wardens; i++) queue.push('warden');
  }

  // Interleave archetypes evenly so waves have rhythmic variety
  const result = [];
  const buckets = {
    swarmer: queue.filter((t) => t === 'swarmer'),
    sniper: queue.filter((t) => t === 'sniper'),
    charger: queue.filter((t) => t === 'charger'),
    warden: queue.filter((t) => t === 'warden'),
  };
  const order = ['swarmer', 'sniper', 'swarmer', 'charger', 'warden'];
  let remaining = queue.length;
  let guard = 0;
  while (remaining > 0 && guard < 200) {
    guard++;
    for (const type of order) {
      if (buckets[type].length > 0) {
        result.push(buckets[type].pop());
        remaining--;
      }
    }
  }
  return result;
}

function queueWave(state, waveNumber) {
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.standard;
  state.wave = waveNumber;
  state.waveActive = true;
  // Opening grace period guarantees the player survives the first few seconds safely
  state.waveGraceTimer = waveNumber === 1 ? 1.15 : 1.35;
  state.waveSpawnQueue = getWaveComposition(waveNumber, state.difficulty);
  state.waveSpawnInterval = Math.max(0.36, 0.92 - (waveNumber - 1) * 0.08 - (diff.id === 'overclock' ? 0.08 : 0));
  state.waveSpawnTimer = 0.2;

  if (state.mapId === 'nairobi') {
    const task = createNairobiTaskState(waveNumber, () => state.nextEntityId++);
    state.activeTask = task;
    state.waveBannerText = `${task.code} · ${task.district} — ${task.title}`;
    state.waveBannerTimer = 2.8;

    // Clear old objective warheads from any prior sector
    state.pickups = state.pickups.filter((pk) => pk.kind !== 'warhead');

    if (task.kind === 'collect') {
      const spec = getNairobiOperationSpec(waveNumber);
      const drops = spec.initialDrops || [];
      for (let i = 0; i < Math.min(drops.length, task.requiredCount); i++) {
        spawnPickup(state, 'warhead', drops[i].x, drops[i].y);
      }
      // If higher endless loop needs extra cores, place them cleanly in open intersections
      for (let extra = drops.length; extra < task.requiredCount; extra++) {
        spawnPickup(
          state,
          'warhead',
          WORLD_W * 0.25 + state.rng() * WORLD_W * 0.5,
          WORLD_H * 0.22 + state.rng() * WORLD_H * 0.56
        );
      }
    }
  } else {
    state.activeTask = null;
    state.waveBannerText = waveNumber > VICTORY_WAVE ? `OVERDRIVE WAVE ${waveNumber}` : `WAVE ${waveNumber} OF ${VICTORY_WAVE}`;
    state.waveBannerTimer = 2.0;
  }

  // Spawn an initial Signal Node in the open arena so the player has an immediate spatial goal
  spawnPickup(state, 'signal', WORLD_W * 0.28 + state.rng() * WORLD_W * 0.44, WORLD_H * 0.25 + state.rng() * WORLD_H * 0.5);
}

export function selectMap(state, mapId) {
  const nextMap = resolveMapId(mapId);
  state.mapId = nextMap;
  return nextMap;
}

export function startRun(state, difficulty = state.difficulty, mapId = state.mapId) {
  const diffKey = DIFFICULTIES[difficulty] ? difficulty : 'standard';
  const diff = DIFFICULTIES[diffKey];
  state.difficulty = diffKey;
  state.mapId = resolveMapId(mapId);
  state.phase = 'playing';
  state.outcome = null;
  state.endless = false;
  state.runTime = 0;
  state.hitstop = 0;
  state.trauma = 0;
  state.shakeX = 0;
  state.shakeY = 0;
  state.defeatBeatTimer = 0;

  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.kills = 0;
  state.nodesCollected = 0;
  state.tasksCompleted = 0;
  state.damageTaken = 0;
  state.activeAttackTokens = 0;
  state.activeTask = null;
  state.endSnapshot = null;

  const p = state.player;
  p.x = WORLD_W * 0.5;
  p.y = WORLD_H * 0.5;
  p.vx = 0;
  p.vy = 0;
  p.aimAngle = 0;
  p.hull = diff.maxHull;
  p.maxHull = diff.maxHull;
  p.energy = 100;
  p.maxEnergy = 100;
  p.weaponId = 'pulse';
  p.fireCooldown = 0;
  p.fireBuffer = 0;
  p.dashCooldown = 0;
  p.dashTimer = 0;
  p.dashBuffer = 0;
  p.invulnTimer = 1.0;
  p.hitFlashTimer = 0;
  p.recoilOffset = 0;
  p.scaleX = 1;
  p.scaleY = 1;
  p.distanceTraveled = 0;
  p.afterimages = [];

  state.enemies = [];
  state.projectiles = [];
  state.enemyProjectiles = [];
  state.pickups = [];

  for (let i = 0; i < MAX_PARTICLES; i++) state.particles[i].active = false;
  for (let i = 0; i < MAX_FLOATING_TEXTS; i++) state.floatingTexts[i].active = false;

  queueWave(state, 1);
  return state;
}

export function continueEndless(state) {
  if (state.phase !== 'gameover' || state.outcome !== 'victory') return false;
  state.endless = true;
  state.outcome = null;
  state.phase = 'playing';
  state.endSnapshot = null;
  state.player.hull = Math.min(state.player.maxHull, state.player.hull + 1);
  state.player.energy = state.player.maxEnergy;
  state.player.invulnTimer = 1.2;
  queueWave(state, state.wave + 1);
  return true;
}

export function togglePause(state) {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    return 'paused';
  }
  if (state.phase === 'paused') {
    state.phase = 'playing';
    return 'playing';
  }
  return state.phase;
}

export function returnToTitle(state) {
  state.phase = 'title';
  state.outcome = null;
  state.hitstop = 0;
  state.trauma = 0;
  state.defeatBeatTimer = 0;
  state.activeTask = null;
  state.enemies = [];
  state.projectiles = [];
  state.enemyProjectiles = [];
  state.pickups = [];
  state.player.x = WORLD_W * 0.5;
  state.player.y = WORLD_H * 0.5;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.afterimages = [];
  return state;
}

export function selectWeapon(state, weaponId) {
  if (!WEAPONS[weaponId]) return false;
  state.player.weaponId = weaponId;
  return true;
}

export function spawnEnemy(state, type, xOverride, yOverride) {
  const spec = ENEMY_SPECS[type] || ENEMY_SPECS.swarmer;
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.standard;

  let x = xOverride;
  let y = yOverride;
  if (x === undefined || y === undefined) {
    // Pick a perimeter spawn far enough from the player
    const edge = Math.floor(state.rng() * 4);
    const margin = ARENA_PAD + 20;
    for (let tries = 0; tries < 8; tries++) {
      const e = (edge + tries) % 4;
      if (e === 0) {
        x = margin + state.rng() * (WORLD_W - margin * 2);
        y = margin;
      } else if (e === 1) {
        x = WORLD_W - margin;
        y = margin + state.rng() * (WORLD_H - margin * 2);
      } else if (e === 2) {
        x = margin + state.rng() * (WORLD_W - margin * 2);
        y = WORLD_H - margin;
      } else {
        x = margin;
        y = margin + state.rng() * (WORLD_H - margin * 2);
      }
      const dx = x - state.player.x;
      const dy = y - state.player.y;
      if (dx * dx + dy * dy > 220 * 220) break;
    }
  }

  const waveSpeedScale = 1 + Math.min(0.32, (state.wave - 1) * 0.055);
  const angleToPlayer = Math.atan2(state.player.y - y, state.player.x - x);

  const enemy = {
    id: state.nextEntityId++,
    type: spec.type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed * diff.enemySpeedMult * waveSpeedScale,
    score: spec.score,
    color: spec.color,
    facing: angleToPlayer,
    spawnTimer: 0.55, // materialize telegraph before enemy becomes harmful
    hitFlashTimer: 0,
    state: 'move', // 'move' | 'telegraph' | 'attack' | 'recover' | 'dying'
    stateTimer: 0.6 + state.rng() * 0.8,
    hasToken: false,
    weavePhase: state.rng() * Math.PI * 2,
    orbitDir: state.rng() < 0.5 ? 1 : -1,
    aimAngle: angleToPlayer,
    chargeDirX: Math.cos(angleToPlayer),
    chargeDirY: Math.sin(angleToPlayer),
    dyingTimer: 0,
    spinRate: 0,
    scaleX: 1,
    scaleY: 1,
  };

  state.enemies.push(enemy);
  return enemy;
}

export function spawnPickup(state, kind, x, y) {
  const margin = ARENA_PAD + 28;
  const px = clamp(x, margin, WORLD_W - margin);
  const py = clamp(y, margin, WORLD_H - margin);
  const pickup = {
    id: state.nextEntityId++,
    kind, // 'signal' | 'repair' | 'warhead'
    x: px,
    y: py,
    radius: kind === 'warhead' ? 14 : kind === 'repair' ? 12 : 11,
    life: kind === 'warhead' ? 999 : 14,
    pulse: state.rng() * Math.PI * 2,
  };
  state.pickups.push(pickup);
  return pickup;
}

function releaseAttackToken(state, enemy) {
  if (enemy.hasToken) {
    enemy.hasToken = false;
    state.activeAttackTokens = Math.max(0, state.activeAttackTokens - 1);
  }
}

function freezeEndSnapshot(state, outcome) {
  state.outcome = outcome;
  if (state.score > state.bestScore) state.bestScore = state.score;
  if (state.wave > state.bestWave) state.bestWave = state.wave;
  state.endSnapshot = {
    outcome,
    mapId: state.mapId,
    score: Math.round(state.score),
    bestScore: Math.round(state.bestScore),
    wave: state.wave,
    bestWave: state.bestWave,
    kills: state.kills,
    nodesCollected: state.nodesCollected,
    tasksCompleted: state.tasksCompleted,
    damageTaken: state.damageTaken,
    hullRemaining: state.player.hull,
    maxHull: state.player.maxHull,
    clearTime: Number(state.runTime.toFixed(1)),
    difficulty: state.difficulty,
  };
  state.phase = 'gameover';
}

function damagePlayer(state, amount, knockX, knockY, events) {
  const p = state.player;
  if (p.invulnTimer > 0 || p.dashTimer > 0 || state.phase !== 'playing') return false;

  p.hull = Math.max(0, p.hull - amount);
  state.damageTaken += amount;
  state.combo = 1;
  state.comboTimer = 0;
  p.invulnTimer = 0.9;
  p.hitFlashTimer = 0.12;
  p.vx += knockX * 260;
  p.vy += knockY * 260;
  p.scaleX = 1.24;
  p.scaleY = 0.78;

  state.hitstop = Math.max(state.hitstop, 0.06);
  state.trauma = Math.min(1, state.trauma + 0.62);
  spawnParticleBurst(state, p.x, p.y, 18, '#DF4F4F', 80, 260, 4, 0.45, 'spark');
  spawnFloatingText(state, p.x, p.y - 24, `-${amount} HULL`, '#DF4F4F');
  events.push({ type: 'player_hurt', hull: p.hull });

  if (p.hull <= 0) {
    state.phase = 'defeat_beat';
    state.defeatBeatTimer = 0.55;
    state.trauma = 0.95;
    spawnParticleBurst(state, p.x, p.y, 28, '#D67A4B', 90, 320, 4.5, 0.6, 'spark');
    events.push({ type: 'defeat_start' });
  }
  return true;
}

function firePlayerWeapon(state, events) {
  const p = state.player;
  let weapon = WEAPONS[p.weaponId] || WEAPONS.pulse;

  // If selected special weapon lacks energy, gracefully fall back to Pulse Bolt so fire never feels dead
  if (p.energy < weapon.energyCost) {
    weapon = WEAPONS.pulse;
    events.push({ type: 'low_energy' });
  } else if (weapon.energyCost > 0) {
    p.energy = Math.max(0, p.energy - weapon.energyCost);
  }

  p.fireCooldown = weapon.cooldown;
  p.recoilOffset = weapon.id === 'rail' ? 7 : weapon.id === 'scatter' ? 5 : 3.2;
  p.scaleX = 0.92;
  p.scaleY = 1.09;

  // Apply gentle recoil pushback
  p.vx -= Math.cos(p.aimAngle) * weapon.recoil;
  p.vy -= Math.sin(p.aimAngle) * weapon.recoil;

  const count = weapon.spreadCount;
  const startAngle = p.aimAngle - ((count - 1) * weapon.spreadAngle) * 0.5;
  const muzzleX = p.x + Math.cos(p.aimAngle) * (p.radius + 7);
  const muzzleY = p.y + Math.sin(p.aimAngle) * (p.radius + 7);

  for (let i = 0; i < count; i++) {
    const angle = startAngle + i * weapon.spreadAngle;
    state.projectiles.push({
      id: state.nextEntityId++,
      weaponId: weapon.id,
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(angle) * weapon.speed,
      vy: Math.sin(angle) * weapon.speed,
      angle,
      radius: weapon.radius,
      damage: weapon.damage,
      pierceLeft: weapon.pierce,
      hitIds: [],
      life: weapon.id === 'rail' ? 1.15 : 1.0,
      color: weapon.color,
    });
  }

  spawnParticleBurst(state, muzzleX, muzzleY, weapon.id === 'rail' ? 8 : 4, weapon.color, 60, 175, 2.5, 0.2, 'spark');
  if (weapon.id === 'rail') {
    state.trauma = Math.min(1, state.trauma + 0.22);
  }
  events.push({ type: 'shoot', weaponId: weapon.id });
}

function updateParticlesAndEffects(state, dt) {
  // Decay camera trauma in real dt even during hitstop
  if (state.trauma > 0) {
    state.trauma = Math.max(0, state.trauma - dt * 1.9);
    const mag = state.trauma * state.trauma * 13;
    state.shakeX = (state.rng() * 2 - 1) * mag;
    state.shakeY = (state.rng() * 2 - 1) * mag;
  } else {
    state.shakeX = 0;
    state.shakeY = 0;
  }

  if (state.waveBannerTimer > 0) {
    state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
  }

  // Hit flash timers tick in real time so hitstop frames gleam crisply
  if (state.player.hitFlashTimer > 0) {
    state.player.hitFlashTimer = Math.max(0, state.player.hitFlashTimer - dt);
  }
  for (let i = 0; i < state.enemies.length; i++) {
    if (state.enemies[i].hitFlashTimer > 0) {
      state.enemies[i].hitFlashTimer = Math.max(0, state.enemies[i].hitFlashTimer - dt);
    }
  }
  if (state.activeTask?.targets) {
    for (let i = 0; i < state.activeTask.targets.length; i++) {
      const tgt = state.activeTask.targets[i];
      if (tgt.hitFlashTimer > 0) {
        tgt.hitFlashTimer = Math.max(0, tgt.hitFlashTimer - dt);
      }
    }
  }

  // Update pooled particles in-place
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const pt = state.particles[i];
    if (!pt.active) continue;
    pt.life -= dt;
    if (pt.life <= 0) {
      pt.active = false;
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    const drag = Math.exp(-5.2 * dt);
    pt.vx *= drag;
    pt.vy *= drag;
  }

  // Update floating texts in-place
  for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
    const ft = state.floatingTexts[i];
    if (!ft.active) continue;
    ft.life -= dt;
    if (ft.life <= 0) {
      ft.active = false;
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= Math.exp(-2.8 * dt);
  }
}

export function stepSimulation(state, rawDt, input = {}) {
  const dt = Math.min(Math.max(rawDt || 0, 0), 0.05);
  const events = [];
  state.time += dt;

  // Title screen ambient world motion
  if (state.phase === 'title') {
    for (let i = 0; i < state.ambientDrones.length; i++) {
      const d = state.ambientDrones[i];
      d.angle += d.orbitSpeed * dt;
      d.x = WORLD_W * 0.64 + Math.cos(d.angle) * d.orbitRadius;
      d.y = WORLD_H * 0.5 + Math.sin(d.angle * 0.85) * (d.orbitRadius * 0.62);
      d.facing = d.angle + (d.orbitSpeed > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    state.player.aimAngle = Math.sin(state.time * 0.7) * 0.55;
    updateParticlesAndEffects(state, dt);
    return events;
  }

  if (state.phase === 'paused' || state.phase === 'gameover') {
    return events;
  }

  // Always tick visual polish (trauma, hit flashes, pooled particles) in real dt
  updateParticlesAndEffects(state, dt);

  // Brief defeat dramatic beat before locking Game Over modal
  if (state.phase === 'defeat_beat') {
    state.defeatBeatTimer -= dt;
    if (state.defeatBeatTimer <= 0) {
      freezeEndSnapshot(state, 'defeat');
      events.push({ type: 'gameover', outcome: 'defeat' });
    }
    return events;
  }

  // Sim-level hitstop freezes gameplay physics briefly on heavy impact
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - dt);
    return events;
  }

  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.standard;
  state.runTime += dt;

  // Weapon selection input
  if (input.weaponId && WEAPONS[input.weaponId]) {
    state.player.weaponId = input.weaponId;
  }

  const p = state.player;

  // Combo decay
  if (state.combo > 1) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 1;
      state.comboTimer = 0;
    }
  }

  // Passive capacitor recharge
  p.energy = Math.min(p.maxEnergy, p.energy + 12.5 * dt);

  // Timers & spring recovery
  if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.recoilOffset *= Math.exp(-18 * dt);
  p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
  p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

  // Input buffering for dash & fire (0.12s window)
  if (input.dashJustPressed) p.dashBuffer = 0.12;
  else if (p.dashBuffer > 0) p.dashBuffer = Math.max(0, p.dashBuffer - dt);

  if (input.fireJustPressed) p.fireBuffer = 0.12;
  else if (p.fireBuffer > 0) p.fireBuffer = Math.max(0, p.fireBuffer - dt);

  // Directional movement vector (supports continuous 360-degree analog joystick + digital WASD)
  const digitalX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const digitalY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const analogX = Number.isFinite(input.moveX) ? input.moveX : 0;
  const analogY = Number.isFinite(input.moveY) ? input.moveY : 0;

  let moveX = digitalX + analogX;
  let moveY = digitalY + analogY;
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 1) {
    moveX /= moveLen;
    moveY /= moveLen;
  }
  const moveDirX = moveLen > 0.001 ? moveX / Math.min(1, moveLen) : 0;
  const moveDirY = moveLen > 0.001 ? moveY / Math.min(1, moveLen) : 0;

  // Aiming: pointer world coords take priority if active, otherwise auto-target nearest live threat or facing
  if (input.pointerActive && Number.isFinite(input.pointerX) && Number.isFinite(input.pointerY)) {
    p.aimAngle = Math.atan2(input.pointerY - p.y, input.pointerX - p.x);
  } else {
    let nearest = null;
    let bestD2 = Infinity;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.state === 'dying') continue;
      const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        nearest = e;
      }
    }
    if (nearest) {
      p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    } else if (moveLen > 0.001) {
      p.aimAngle = Math.atan2(moveDirY, moveDirX);
    }
  }

  // Dash activation
  if (p.dashBuffer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    p.dashBuffer = 0;
    p.dashTimer = 0.17;
    p.dashCooldown = 1.05;
    p.dashDirX = moveLen > 0.001 ? moveDirX : Math.cos(p.aimAngle);
    p.dashDirY = moveLen > 0.001 ? moveDirY : Math.sin(p.aimAngle);
    p.scaleX = 1.28;
    p.scaleY = 0.76;
    spawnParticleBurst(state, p.x, p.y, 10, '#52C4A0', 70, 210, 3, 0.28, 'spark');
    events.push({ type: 'dash' });
  }

  // Player velocity integration
  const prevX = p.x;
  const prevY = p.y;
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    const dashSpeed = 620;
    p.vx = p.dashDirX * dashSpeed;
    p.vy = p.dashDirY * dashSpeed;
    p.afterimages.push({ x: p.x, y: p.y, angle: p.aimAngle, alpha: 0.55 });
    if (p.afterimages.length > 6) p.afterimages.shift();
  } else {
    const accel = 1650;
    const maxSpeed = 265;
    p.vx += moveX * accel * dt;
    p.vy += moveY * accel * dt;
    const drag = Math.exp(-7.8 * dt);
    p.vx *= drag;
    p.vy *= drag;
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > maxSpeed) {
      p.vx = (p.vx / spd) * maxSpeed;
      p.vy = (p.vy / spd) * maxSpeed;
    }
  }

  p.x = clamp(p.x + p.vx * dt, ARENA_PAD + p.radius, WORLD_W - ARENA_PAD - p.radius);
  p.y = clamp(p.y + p.vy * dt, ARENA_PAD + p.radius, WORLD_H - ARENA_PAD - p.radius);
  p.distanceTraveled += Math.hypot(p.x - prevX, p.y - prevY);

  // Fade dash afterimages
  for (let i = p.afterimages.length - 1; i >= 0; i--) {
    p.afterimages[i].alpha -= dt * 3.2;
    if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
  }

  // Fire weapon
  if ((input.fireHeld || p.fireBuffer > 0) && p.fireCooldown <= 0) {
    p.fireBuffer = 0;
    firePlayerWeapon(state, events);
  }

  // Wave spawning logic
  if (state.waveActive) {
    if (state.waveGraceTimer > 0) {
      state.waveGraceTimer = Math.max(0, state.waveGraceTimer - dt);
    } else if (state.waveSpawnQueue.length > 0) {
      state.waveSpawnTimer -= dt;
      if (state.waveSpawnTimer <= 0) {
        const nextType = state.waveSpawnQueue.shift();
        spawnEnemy(state, nextType);
        state.waveSpawnTimer = state.waveSpawnInterval;
      }
    }
  }

  // Update player projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const b = state.projectiles[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (
      b.life <= 0 ||
      b.x < ARENA_PAD ||
      b.x > WORLD_W - ARENA_PAD ||
      b.y < ARENA_PAD ||
      b.y > WORLD_H - ARENA_PAD
    ) {
      spawnParticleBurst(state, clamp(b.x, ARENA_PAD, WORLD_W - ARENA_PAD), clamp(b.y, ARENA_PAD, WORLD_H - ARENA_PAD), 4, b.color, 40, 120, 2.2, 0.18, 'spark');
      state.projectiles.splice(i, 1);
      continue;
    }

    let consumed = false;
    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (e.state === 'dying' || e.spawnTimer > 0.25) continue;
      if (b.hitIds.includes(e.id)) continue;

      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const hitDist = b.radius + e.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        // Check Warden frontal brass shield (Rail Piercer punches straight through!)
        let blocked = false;
        if (e.type === 'warden' && b.weaponId !== 'rail') {
          const incomingAngle = Math.atan2(b.y - e.y, b.x - e.x);
          const diffAngle = Math.abs(normalizeAngle(incomingAngle - e.facing));
          if (diffAngle <= ENEMY_SPECS.warden.shieldHalfAngle) {
            blocked = true;
          }
        }

        if (blocked) {
          spawnParticleBurst(state, b.x, b.y, 8, '#E9B44C', 90, 220, 2.8, 0.25, 'spark');
          spawnFloatingText(state, e.x, e.y - 24, 'SHIELD', '#E9B44C');
          events.push({ type: 'shield_block' });
          consumed = true;
          break;
        }

        // Apply damage
        b.hitIds.push(e.id);
        e.hp -= b.damage;
        e.hitFlashTimer = 0.065;
        e.scaleX = 1.22;
        e.scaleY = 0.82;
        const bLen = Math.hypot(b.vx, b.vy) || 1;
        e.vx += (b.vx / bLen) * (b.weaponId === 'rail' ? 210 : 120);
        e.vy += (b.vy / bLen) * (b.weaponId === 'rail' ? 210 : 120);

        if (e.hp <= 0) {
          releaseAttackToken(state, e);
          e.state = 'dying';
          e.dyingTimer = 0.32;
          e.spinRate = (state.rng() < 0.5 ? -1 : 1) * (10 + state.rng() * 6);
          state.kills += 1;
          const gained = Math.round(e.score * state.combo * diff.scoreMult);
          state.score += gained;
          state.combo = Math.min(5, state.combo + 1);
          state.comboTimer = 4.2;
          p.energy = Math.min(p.maxEnergy, p.energy + 8);

          state.hitstop = Math.max(state.hitstop, b.weaponId === 'rail' ? 0.055 : 0.035);
          state.trauma = Math.min(1, state.trauma + (e.type === 'warden' ? 0.42 : 0.24));
          spawnParticleBurst(state, e.x, e.y, 16, e.color, 70, 250, 3.6, 0.42, 'square');
          spawnFloatingText(state, e.x, e.y - 16, `+${gained}`, '#F4EFE9');
          events.push({ type: 'kill', enemyType: e.type, score: gained });

          // Drop pickups opportunistically
          const dropRoll = state.rng();
          if (p.hull < p.maxHull && dropRoll < 0.16) {
            spawnPickup(state, 'repair', e.x, e.y);
          } else if (dropRoll < 0.42) {
            spawnPickup(state, 'signal', e.x, e.y);
          }
        } else {
          if (b.weaponId === 'rail') {
            state.hitstop = Math.max(state.hitstop, 0.032);
          }
          spawnParticleBurst(state, b.x, b.y, 6, '#F4EFE9', 50, 150, 2.4, 0.22, 'spark');
          events.push({ type: 'hit', enemyType: e.type });
        }

        if (b.pierceLeft > 0) {
          b.pierceLeft -= 1;
        } else {
          consumed = true;
          break;
        }
      }
    }

    // Check collisions against Nairobi destructible warring targets (Jammers, Siege Turrets, Command Citadels)
    if (!consumed && state.activeTask?.kind === 'destroy' && state.activeTask.targets.length > 0) {
      const targets = state.activeTask.targets;
      for (let tIdx = 0; tIdx < targets.length; tIdx++) {
        const tgt = targets[tIdx];
        if (tgt.destroyed) continue;
        if (b.hitIds.includes(tgt.id)) continue;

        const dx = b.x - tgt.x;
        const dy = b.y - tgt.y;
        const hitDist = b.radius + tgt.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          b.hitIds.push(tgt.id);
          tgt.hp = Math.max(0, tgt.hp - b.damage);
          tgt.hitFlashTimer = 0.085;

          if (tgt.hp <= 0) {
            tgt.destroyed = true;
            tgt.telegraphTimer = 0;
            state.activeTask.progress += 1;
            const gained = Math.round(260 * state.combo * diff.scoreMult);
            state.score += gained;
            state.combo = Math.min(5, state.combo + 1);
            state.comboTimer = 4.5;
            p.energy = Math.min(p.maxEnergy, p.energy + 18);
            state.hitstop = Math.max(state.hitstop, 0.055);
            state.trauma = Math.min(1, state.trauma + 0.45);
            spawnParticleBurst(state, tgt.x, tgt.y, 24, '#F5B842', 85, 290, 4.2, 0.5, 'spark');
            spawnFloatingText(state, tgt.x, tgt.y - 24, `${tgt.label} DOWN`, '#52C4A0');
            spawnPickup(state, p.hull < p.maxHull ? 'repair' : 'signal', tgt.x, tgt.y);
            events.push({ type: 'task_target_destroyed', targetKind: tgt.kind, label: tgt.label });
          } else {
            spawnParticleBurst(state, b.x, b.y, 7, '#F5B842', 50, 175, 2.6, 0.24, 'spark');
            events.push({ type: 'task_target_hit', targetKind: tgt.kind });
          }

          if (b.pierceLeft > 0) {
            b.pierceLeft -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }
    }

    if (consumed) {
      state.projectiles.splice(i, 1);
    }
  }

  // Update enemies with 4 distinct movement/behavior policies
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];

    // KO topple/dissolve transition before removal
    if (e.state === 'dying') {
      e.dyingTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= Math.exp(-6 * dt);
      e.vy *= Math.exp(-6 * dt);
      e.facing += e.spinRate * dt;
      if (e.dyingTimer <= 0) {
        state.enemies.splice(i, 1);
      }
      continue;
    }

    e.scaleX += (1 - e.scaleX) * Math.min(1, dt * 12);
    e.scaleY += (1 - e.scaleY) * Math.min(1, dt * 12);

    if (e.spawnTimer > 0) {
      e.spawnTimer = Math.max(0, e.spawnTimer - dt);
      e.facing = Math.atan2(p.y - e.y, p.x - e.x);
      continue;
    }

    const toPlayerX = p.x - e.x;
    const toPlayerY = p.y - e.y;
    const dist = Math.hypot(toPlayerX, toPlayerY) || 1;
    const dirX = toPlayerX / dist;
    const dirY = toPlayerY / dist;
    const angleToPlayer = Math.atan2(toPlayerY, toPlayerX);

    if (e.type === 'swarmer') {
      // Policy 1: Chaser/Flanker — sinusoidal weaving flank around direct approach
      e.weavePhase += dt * 4.4;
      const perpX = -dirY;
      const perpY = dirX;
      const weave = Math.sin(e.weavePhase) * 0.52;
      const goalVx = (dirX + perpX * weave) * e.speed;
      const goalVy = (dirY + perpY * weave) * e.speed;
      e.vx += (goalVx - e.vx) * Math.min(1, dt * 6.5);
      e.vy += (goalVy - e.vy) * Math.min(1, dt * 6.5);
      e.facing = Math.atan2(e.vy, e.vx);
    } else if (e.type === 'sniper') {
      // Policy 2: Kiter/Ranged — holds standoff ring, acquires attack token, shows 0.58s laser telegraph, fires lance
      const spec = ENEMY_SPECS.sniper;
      if (e.state === 'move') {
        let radial = 0;
        if (dist < spec.preferredMinDist) radial = -1;
        else if (dist > spec.preferredMaxDist) radial = 1;
        const strafeX = -dirY * e.orbitDir * 0.72;
        const strafeY = dirX * e.orbitDir * 0.72;
        const goalVx = (dirX * radial + strafeX) * e.speed;
        const goalVy = (dirY * radial + strafeY) * e.speed;
        e.vx += (goalVx - e.vx) * Math.min(1, dt * 5);
        e.vy += (goalVy - e.vy) * Math.min(1, dt * 5);
        e.facing = angleToPlayer;

        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && state.activeAttackTokens < diff.tokenPool) {
          e.state = 'telegraph';
          e.stateTimer = spec.telegraphDuration;
          e.aimAngle = angleToPlayer;
          e.hasToken = true;
          state.activeAttackTokens += 1;
          events.push({ type: 'telegraph', enemyType: 'sniper' });
        }
      } else if (e.state === 'telegraph') {
        e.vx *= Math.exp(-10 * dt);
        e.vy *= Math.exp(-10 * dt);
        // Track player smoothly during first 60% of windup, then lock line so player can dodge!
        if (e.stateTimer > spec.telegraphDuration * 0.35) {
          e.aimAngle = angleToPlayer;
        }
        e.facing = e.aimAngle;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          state.enemyProjectiles.push({
            id: state.nextEntityId++,
            x: e.x + Math.cos(e.aimAngle) * (e.radius + 6),
            y: e.y + Math.sin(e.aimAngle) * (e.radius + 6),
            vx: Math.cos(e.aimAngle) * spec.projectileSpeed,
            vy: Math.sin(e.aimAngle) * spec.projectileSpeed,
            angle: e.aimAngle,
            radius: 6,
            life: 2.2,
            color: '#DF4F4F',
          });
          spawnParticleBurst(state, e.x + Math.cos(e.aimAngle) * e.radius, e.y + Math.sin(e.aimAngle) * e.radius, 6, '#DF4F4F', 50, 150, 2.5, 0.25, 'spark');
          releaseAttackToken(state, e);
          e.state = 'move';
          e.stateTimer = spec.cooldownDuration + state.rng() * 0.5;
          events.push({ type: 'enemy_fire' });
        }
      }
    } else if (e.type === 'charger') {
      // Policy 3: Line-of-Sight Charger — stalks, anchors with 0.65s ground lane telegraph, lunges fast, then recovers
      const spec = ENEMY_SPECS.charger;
      if (e.state === 'move') {
        e.vx += (dirX * e.speed - e.vx) * Math.min(1, dt * 4.5);
        e.vy += (dirY * e.speed - e.vy) * Math.min(1, dt * 4.5);
        e.facing = angleToPlayer;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && dist < 420 && state.activeAttackTokens < diff.tokenPool) {
          e.state = 'telegraph';
          e.stateTimer = spec.telegraphDuration;
          e.aimAngle = angleToPlayer;
          e.chargeDirX = Math.cos(angleToPlayer);
          e.chargeDirY = Math.sin(angleToPlayer);
          e.hasToken = true;
          state.activeAttackTokens += 1;
          e.scaleX = 1.24;
          e.scaleY = 0.78;
          events.push({ type: 'telegraph', enemyType: 'charger' });
        }
      } else if (e.state === 'telegraph') {
        e.vx *= Math.exp(-12 * dt);
        e.vy *= Math.exp(-12 * dt);
        if (e.stateTimer > spec.telegraphDuration * 0.4) {
          e.aimAngle = angleToPlayer;
          e.chargeDirX = Math.cos(angleToPlayer);
          e.chargeDirY = Math.sin(angleToPlayer);
        }
        e.facing = e.aimAngle;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = spec.chargeDuration;
          e.vx = e.chargeDirX * spec.chargeSpeed * diff.enemySpeedMult;
          e.vy = e.chargeDirY * spec.chargeSpeed * diff.enemySpeedMult;
          e.scaleX = 1.3;
          e.scaleY = 0.74;
          spawnParticleBurst(state, e.x, e.y, 10, '#E9B44C', 60, 180, 3, 0.3, 'spark');
          events.push({ type: 'charger_lunge' });
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (
          e.stateTimer <= 0 ||
          e.x <= ARENA_PAD + e.radius + 2 ||
          e.x >= WORLD_W - ARENA_PAD - e.radius - 2 ||
          e.y <= ARENA_PAD + e.radius + 2 ||
          e.y >= WORLD_H - ARENA_PAD - e.radius - 2
        ) {
          releaseAttackToken(state, e);
          e.state = 'recover';
          e.stateTimer = spec.recoverDuration;
          e.vx *= 0.25;
          e.vy *= 0.25;
        }
      } else if (e.state === 'recover') {
        e.vx *= Math.exp(-8 * dt);
        e.vy *= Math.exp(-8 * dt);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'move';
          e.stateTimer = 1.2 + state.rng() * 0.6;
        }
      }
    } else if (e.type === 'warden') {
      // Policy 4: Shielded Front Orbiter — slowly turns frontal brass shield toward player while advancing at an arc
      const angleDelta = normalizeAngle(angleToPlayer - e.facing);
      const maxTurn = 1.75 * dt; // Slow turn rate lets agile players flank or dash behind!
      e.facing = normalizeAngle(e.facing + clamp(angleDelta, -maxTurn, maxTurn));
      const strafeX = -dirY * e.orbitDir * 0.45;
      const strafeY = dirX * e.orbitDir * 0.45;
      const goalVx = (dirX * 0.8 + strafeX) * e.speed;
      const goalVy = (dirY * 0.8 + strafeY) * e.speed;
      e.vx += (goalVx - e.vx) * Math.min(1, dt * 4.5);
      e.vy += (goalVy - e.vy) * Math.min(1, dt * 4.5);
    }

    // Soft enemy-to-enemy separation so silhouettes stay crisp and never stack into one blob
    for (let j = i - 1; j >= 0; j--) {
      const other = state.enemies[j];
      if (other.state === 'dying') continue;
      const sx = e.x - other.x;
      const sy = e.y - other.y;
      const minSep = e.radius + other.radius + 6;
      const d2 = sx * sx + sy * sy;
      if (d2 > 0.01 && d2 < minSep * minSep) {
        const d = Math.sqrt(d2);
        const push = ((minSep - d) / minSep) * 140 * dt;
        const nx = sx / d;
        const ny = sy / d;
        e.vx += nx * push;
        e.vy += ny * push;
        other.vx -= nx * push;
        other.vy -= ny * push;
      }
    }

    e.x = clamp(e.x + e.vx * dt, ARENA_PAD + e.radius, WORLD_W - ARENA_PAD - e.radius);
    e.y = clamp(e.y + e.vy * dt, ARENA_PAD + e.radius, WORLD_H - ARENA_PAD - e.radius);

    // Contact collision with player
    const cdx = p.x - e.x;
    const cdy = p.y - e.y;
    const contactDist = p.radius + e.radius - 3;
    if (cdx * cdx + cdy * cdy <= contactDist * contactDist) {
      const cLen = Math.hypot(cdx, cdy) || 1;
      damagePlayer(state, 1, cdx / cLen, cdy / cLen, events);
    }
  }

  // Update enemy projectiles
  for (let i = state.enemyProjectiles.length - 1; i >= 0; i--) {
    const ep = state.enemyProjectiles[i];
    ep.life -= dt;
    ep.x += ep.vx * dt;
    ep.y += ep.vy * dt;

    if (
      ep.life <= 0 ||
      ep.x < ARENA_PAD ||
      ep.x > WORLD_W - ARENA_PAD ||
      ep.y < ARENA_PAD ||
      ep.y > WORLD_H - ARENA_PAD
    ) {
      spawnParticleBurst(state, clamp(ep.x, ARENA_PAD, WORLD_W - ARENA_PAD), clamp(ep.y, ARENA_PAD, WORLD_H - ARENA_PAD), 5, ep.color, 40, 120, 2.5, 0.2, 'spark');
      state.enemyProjectiles.splice(i, 1);
      continue;
    }

    const dx = p.x - ep.x;
    const dy = p.y - ep.y;
    const hitDist = p.radius + ep.radius - 2;
    if (dx * dx + dy * dy <= hitDist * hitDist && p.dashTimer <= 0) {
      const len = Math.hypot(ep.vx, ep.vy) || 1;
      damagePlayer(state, 1, ep.vx / len, ep.vy / len, events);
      state.enemyProjectiles.splice(i, 1);
    }
  }

  // Update & collect pickups
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pk = state.pickups[i];
    pk.life -= dt;
    pk.pulse += dt * 4.5;
    if (pk.life <= 0) {
      state.pickups.splice(i, 1);
      continue;
    }

    // Gentle magnetic pull when close
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 86) {
      pk.x += (dx / d) * 240 * dt;
      pk.y += (dy / d) * 240 * dt;
    }

    if (d <= p.radius + pk.radius + 4) {
      if (pk.kind === 'warhead') {
        if (state.activeTask?.kind === 'collect') {
          state.activeTask.collected += 1;
          state.activeTask.progress = state.activeTask.collected;
        }
        state.nodesCollected += 1;
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = 4.8;
        p.energy = Math.min(p.maxEnergy, p.energy + 40);
        const bonus = Math.round(220 * state.combo * diff.scoreMult);
        state.score += bonus;
        const countLabel = state.activeTask?.kind === 'collect'
          ? `CORE ${state.activeTask.collected}/${state.activeTask.requiredCount}`
          : `+${bonus}`;
        spawnFloatingText(state, pk.x, pk.y - 16, countLabel, '#52C4A0');
        spawnParticleBurst(state, pk.x, pk.y, 16, '#52C4A0', 65, 210, 3.6, 0.42, 'spark');
      } else if (pk.kind === 'repair') {
        if (p.hull < p.maxHull) {
          p.hull = Math.min(p.maxHull, p.hull + 1);
          spawnFloatingText(state, pk.x, pk.y - 12, '+1 HULL', '#38B288');
        } else {
          const bonus = Math.round(150 * diff.scoreMult);
          state.score += bonus;
          spawnFloatingText(state, pk.x, pk.y - 12, `+${bonus}`, '#38B288');
        }
        spawnParticleBurst(state, pk.x, pk.y, 10, '#38B288', 50, 160, 3, 0.35, 'square');
      } else {
        state.nodesCollected += 1;
        state.combo = Math.min(5, state.combo + 1);
        state.comboTimer = 4.6;
        p.energy = Math.min(p.maxEnergy, p.energy + 34);
        const bonus = Math.round(120 * state.combo * diff.scoreMult);
        state.score += bonus;
        spawnFloatingText(state, pk.x, pk.y - 12, `+${bonus} · x${state.combo}`, '#E9B44C');
        spawnParticleBurst(state, pk.x, pk.y, 10, '#E9B44C', 50, 170, 3, 0.34, 'spark');
      }
      events.push({ type: 'pickup', kind: pk.kind });
      state.pickups.splice(i, 1);
    }
  }

  // ── NAIROBI CITY WARRING TASK PROGRESSION & SIEGE TURRET LOGIC ──
  if (state.phase === 'playing' && state.mapId === 'nairobi' && state.activeTask && !state.activeTask.completed) {
    const task = state.activeTask;

    if (task.kind === 'capture' && task.zone) {
      const z = task.zone;
      z.pulse += dt * 3.2;
      const distToZone = Math.hypot(p.x - z.x, p.y - z.y);
      z.playerInside = distToZone <= z.radius;

      let enemyInside = false;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.state === 'dying' || e.spawnTimer > 0) continue;
        if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + 12) {
          enemyInside = true;
          break;
        }
      }
      z.contested = z.playerInside && enemyInside;

      if (z.playerInside) {
        const rate = z.contested ? 0.55 : 1.0;
        task.progress = Math.min(task.goal, task.progress + dt * rate);
      }
    } else if (task.kind === 'destroy' && task.targets.length > 0 && state.waveGraceTimer <= 0) {
      // Active Nairobi siege turrets & command uplinks telegraph and fire plasma volleys
      for (let i = 0; i < task.targets.length; i++) {
        const tgt = task.targets[i];
        if (tgt.destroyed || !tgt.fires) continue;
        const aimToPlayer = Math.atan2(p.y - tgt.y, p.x - tgt.x);
        if (tgt.telegraphTimer > 0) {
          tgt.telegraphTimer -= dt;
          if (tgt.telegraphTimer > 0.2) {
            tgt.aimAngle = aimToPlayer;
          }
          if (tgt.telegraphTimer <= 0) {
            const shotSpeed = tgt.kind === 'command' ? 355 : 325;
            state.enemyProjectiles.push({
              id: state.nextEntityId++,
              x: tgt.x + Math.cos(tgt.aimAngle) * (tgt.radius + 6),
              y: tgt.y + Math.sin(tgt.aimAngle) * (tgt.radius + 6),
              vx: Math.cos(tgt.aimAngle) * shotSpeed,
              vy: Math.sin(tgt.aimAngle) * shotSpeed,
              angle: tgt.aimAngle,
              radius: 6,
              life: 2.3,
              color: '#FF5454',
            });
            spawnParticleBurst(
              state,
              tgt.x + Math.cos(tgt.aimAngle) * tgt.radius,
              tgt.y + Math.sin(tgt.aimAngle) * tgt.radius,
              6,
              '#FF5454',
              45,
              140,
              2.6,
              0.24,
              'spark'
            );
            tgt.fireTimer = tgt.fireCooldown;
            events.push({ type: 'enemy_fire' });
          }
        } else {
          tgt.aimAngle = aimToPlayer;
          tgt.fireTimer -= dt;
          if (tgt.fireTimer <= 0) {
            tgt.telegraphTimer = 0.58;
            events.push({ type: 'telegraph', enemyType: 'sniper' });
          }
        }
      }
    }

    // Check Nairobi Warring Task Completion!
    const doneValue = task.kind === 'collect' ? task.collected : task.progress;
    if (doneValue >= task.goal) {
      task.completed = true;
      state.tasksCompleted += 1;
      const taskBonus = Math.round(task.rewardScore * diff.scoreMult);
      state.score += taskBonus;
      if (state.score > state.bestScore) state.bestScore = state.score;
      if (p.hull < p.maxHull) {
        p.hull = Math.min(p.maxHull, p.hull + 1);
      }
      p.energy = Math.min(p.maxEnergy, p.energy + 35);

      // EMP shockwave clears active hostile stragglers on mission success
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (e.state !== 'dying') {
          releaseAttackToken(state, e);
          e.state = 'dying';
          e.dyingTimer = 0.28;
          e.spinRate = 12;
          spawnParticleBurst(state, e.x, e.y, 10, '#52C4A0', 60, 210, 3.2, 0.36, 'spark');
        }
      }
      state.enemyProjectiles = [];
      state.waveSpawnQueue = [];
      state.trauma = Math.min(1, state.trauma + 0.32);
      spawnFloatingText(state, p.x, p.y - 28, `${task.code} COMPLETE +${taskBonus}`, '#52C4A0');
      events.push({ type: 'task_complete', code: task.code, title: task.title, bonus: taskBonus });
      events.push({ type: 'wave_clear', wave: state.wave, bonus: taskBonus });

      if (!state.endless && state.wave >= VICTORY_WAVE) {
        freezeEndSnapshot(state, 'victory');
        events.push({ type: 'victory' });
      } else {
        queueWave(state, state.wave + 1);
      }
    }
  }

  // Track best score/wave continuously
  if (state.score > state.bestScore) state.bestScore = state.score;
  if (state.wave > state.bestWave) state.bestWave = state.wave;

  // Check wave completion (Bay mode completes sector on enemy clear; Nairobi spawns reinforcements until Task completes)
  if (
    state.phase === 'playing' &&
    state.waveActive &&
    state.waveGraceTimer <= 0 &&
    state.waveSpawnQueue.length === 0 &&
    state.enemies.length === 0
  ) {
    if (state.mapId === 'nairobi' && state.activeTask && !state.activeTask.completed) {
      state.waveSpawnQueue = state.wave >= 3 ? ['swarmer', 'charger', 'sniper'] : ['swarmer', 'swarmer', 'sniper'];
      state.waveSpawnTimer = 1.8;
    } else {
      const waveBonus = Math.round(250 * state.wave * diff.scoreMult);
      state.score += waveBonus;
      if (state.score > state.bestScore) state.bestScore = state.score;
      events.push({ type: 'wave_clear', wave: state.wave, bonus: waveBonus });

      if (!state.endless && state.wave >= VICTORY_WAVE) {
        freezeEndSnapshot(state, 'victory');
        events.push({ type: 'victory' });
      } else {
        queueWave(state, state.wave + 1);
      }
    }
  }

  return events;
}
