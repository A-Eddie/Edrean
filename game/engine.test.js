import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_W,
  WORLD_H,
  ARENA_PAD,
  VICTORY_WAVE,
  createGameState,
  startRun,
  stepSimulation,
  togglePause,
  returnToTitle,
  selectWeapon,
  spawnEnemy,
  spawnPickup,
  continueEndless,
  getWaveComposition,
} from './engine.js';

test('boots into title state and transitions cleanly to playing on startRun', () => {
  const state = createGameState({ seed: 42 });
  assert.equal(state.phase, 'title');
  assert.equal(state.player.hull, 5);

  // Ambient title step keeps player safe and advances ambient drones
  const initialAngle = state.ambientDrones[0].angle;
  stepSimulation(state, 0.05, {});
  assert.notEqual(state.ambientDrones[0].angle, initialAngle);
  assert.equal(state.enemies.length, 0);

  startRun(state, 'standard');
  assert.equal(state.phase, 'playing');
  assert.equal(state.wave, 1);
  assert.equal(state.score, 0);
  assert.equal(state.player.hull, 5);
  assert.ok(state.waveGraceTimer > 0.5, 'opening grace period prevents instant spawn damage');
});

test('survives opening seconds with zero input and clamps extreme dt safely', () => {
  const state = createGameState({ seed: 101 });
  startRun(state, 'standard');

  // Simulate 2.5 seconds with zero input
  for (let i = 0; i < 50; i++) {
    stepSimulation(state, 0.05, {});
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.player.hull, 5);

  // Huge raw dt should clamp to 0.05s and never tunnel out of arena
  stepSimulation(state, 10.0, { right: true });
  assert.ok(state.player.x <= WORLD_W - ARENA_PAD - state.player.radius);
  assert.ok(state.player.x >= ARENA_PAD + state.player.radius);
});

test('movement, dash cooldown, invulnerability, and pause toggle work correctly', () => {
  const state = createGameState({ seed: 7 });
  startRun(state, 'standard');
  const startX = state.player.x;

  for (let i = 0; i < 10; i++) {
    stepSimulation(state, 0.02, { right: true });
  }
  assert.ok(state.player.x > startX + 20, 'player should move right');

  // Trigger dash
  const events = stepSimulation(state, 0.016, { right: true, dashJustPressed: true });
  assert.ok(events.some((e) => e.type === 'dash'));
  assert.ok(state.player.dashTimer > 0);
  assert.ok(state.player.dashCooldown > 0.5);

  // Pause freezes simulation
  assert.equal(togglePause(state), 'paused');
  const pausedX = state.player.x;
  stepSimulation(state, 0.05, { right: true });
  assert.equal(state.player.x, pausedX);
  assert.equal(togglePause(state), 'playing');
});

test('weapons switch cleanly, scatter fires 3 bolts, and rail piercer penetrates Warden shield while pulse deflects', () => {
  const state = createGameState({ seed: 99 });
  startRun(state, 'standard');
  state.waveSpawnQueue = [];
  state.waveGraceTimer = 0;

  // Test Arc Scatter produces 3 bolts and consumes energy
  selectWeapon(state, 'scatter');
  const energyBefore = state.player.energy;
  stepSimulation(state, 0.016, { fireJustPressed: true, pointerActive: true, pointerX: state.player.x + 200, pointerY: state.player.y });
  assert.equal(state.projectiles.length, 3);
  assert.ok(state.player.energy < energyBefore);

  // Reset projectiles and place a Warden directly to the right facing the player
  state.projectiles = [];
  state.player.fireCooldown = 0;
  const warden = spawnEnemy(state, 'warden', state.player.x + 90, state.player.y);
  warden.spawnTimer = 0;
  warden.facing = Math.PI; // facing directly left toward player

  // Fire Pulse Bolt into frontal brass shield -> should deflect (0 damage)
  selectWeapon(state, 'pulse');
  let blocked = false;
  stepSimulation(state, 0.016, { fireJustPressed: true, pointerActive: true, pointerX: warden.x, pointerY: warden.y });
  for (let i = 0; i < 15; i++) {
    const ev = stepSimulation(state, 0.016, {});
    if (ev.some((e) => e.type === 'shield_block')) blocked = true;
  }
  assert.equal(blocked, true, 'Pulse Bolt should be deflected by Warden frontal shield');
  assert.equal(warden.hp, warden.maxHp);

  // Fire Rail Piercer into frontal shield -> should pierce and deal 3 damage!
  state.projectiles = [];
  state.player.fireCooldown = 0;
  state.player.energy = 100;
  selectWeapon(state, 'rail');
  stepSimulation(state, 0.016, { fireJustPressed: true, pointerActive: true, pointerX: warden.x, pointerY: warden.y });
  for (let i = 0; i < 15; i++) {
    stepSimulation(state, 0.016, {});
  }
  assert.equal(warden.hp, warden.maxHp - 3, 'Rail Piercer should pierce Warden frontal shield');
});

test('sniper and charger obey telegraph windup and attack token pool limits', () => {
  const state = createGameState({ seed: 123 });
  startRun(state, 'standard'); // tokenPool = 3
  state.waveSpawnQueue = [];

  // Spawn 5 snipers ready to telegraph immediately
  for (let i = 0; i < 5; i++) {
    const sn = spawnEnemy(state, 'sniper', 140 + i * 140, 120);
    sn.spawnTimer = 0;
    sn.stateTimer = 0;
  }

  stepSimulation(state, 0.016, {});
  const telegraphing = state.enemies.filter((e) => e.state === 'telegraph').length;
  assert.ok(telegraphing <= 3, `expected <= 3 simultaneous attackers, got ${telegraphing}`);
  assert.equal(state.activeAttackTokens, telegraphing);

  // Advance through telegraph duration -> sniper fires enemy projectile and releases token
  for (let i = 0; i < 45; i++) {
    stepSimulation(state, 0.02, {});
  }
  assert.ok(state.enemyProjectiles.length > 0, 'snipers should fire after telegraph windup');
});

test('enemy enters KO dying state before removal and drops score + pickups', () => {
  const state = createGameState({ seed: 55 });
  startRun(state, 'standard');
  state.waveSpawnQueue = [];
  state.player.energy = 100;

  const swarmer = spawnEnemy(state, 'swarmer', state.player.x + 80, state.player.y);
  swarmer.spawnTimer = 0;
  swarmer.hp = 1;

  selectWeapon(state, 'pulse');
  stepSimulation(state, 0.016, { fireJustPressed: true, pointerActive: true, pointerX: swarmer.x, pointerY: swarmer.y });

  let sawDying = false;
  for (let i = 0; i < 20; i++) {
    stepSimulation(state, 0.016, {});
    if (swarmer.state === 'dying') sawDying = true;
  }
  assert.equal(sawDying, true, 'defeated enemy must transition through KO dying state');
  assert.equal(state.kills, 1);
  assert.ok(state.score >= 100);

  // After KO dissolve duration completes, enemy is cleaned up
  for (let i = 0; i < 30; i++) {
    stepSimulation(state, 0.02, {});
  }
  assert.equal(state.enemies.length, 0);
});

test('pickup collection increases combo, energy, and hull repair', () => {
  const state = createGameState({ seed: 12 });
  startRun(state, 'standard');
  state.player.hull = 3;
  state.player.energy = 40;

  spawnPickup(state, 'signal', state.player.x + 5, state.player.y);
  spawnPickup(state, 'repair', state.player.x - 5, state.player.y);

  const events = stepSimulation(state, 0.016, {});
  assert.equal(events.filter((e) => e.type === 'pickup').length, 2);
  assert.equal(state.player.hull, 4);
  assert.ok(state.player.energy > 70);
  assert.equal(state.nodesCollected, 1);
  assert.ok(state.combo >= 2);
});

test('defeat is reachable when hull hits 0 and freezes immutable endSnapshot', () => {
  const state = createGameState({ seed: 88 });
  startRun(state, 'standard');
  state.waveSpawnQueue = [];
  state.player.hull = 1;
  state.player.invulnTimer = 0;

  // Place enemy directly on player to trigger final hit
  const sw = spawnEnemy(state, 'swarmer', state.player.x, state.player.y);
  sw.spawnTimer = 0;

  stepSimulation(state, 0.016, {});
  assert.equal(state.player.hull, 0);
  assert.equal(state.phase, 'defeat_beat');

  // Tick through defeat beat (including brief hitstop + 0.55s beat)
  for (let i = 0; i < 50; i++) {
    stepSimulation(state, 0.02, {});
  }
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'defeat');
  assert.ok(state.endSnapshot);
  assert.equal(state.endSnapshot.outcome, 'defeat');
  assert.equal(state.endSnapshot.hullRemaining, 0);
});

test('clearing Wave 5 triggers Victory and supports Continue Endless and Return to Title', () => {
  const state = createGameState({ seed: 314 });
  startRun(state, 'standard');
  state.wave = VICTORY_WAVE;
  state.waveGraceTimer = 0;
  state.waveSpawnQueue = [];
  state.enemies = [];

  const events = stepSimulation(state, 0.016, {});
  assert.ok(events.some((e) => e.type === 'victory'));
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'victory');
  assert.equal(state.endSnapshot.outcome, 'victory');
  assert.equal(state.endSnapshot.wave, VICTORY_WAVE);

  // Continue into endless overdrive Wave 6
  assert.equal(continueEndless(state), true);
  assert.equal(state.phase, 'playing');
  assert.equal(state.wave, VICTORY_WAVE + 1);
  assert.equal(state.endless, true);
  assert.ok(getWaveComposition(6, 'overclock').length > getWaveComposition(1, 'standard').length);

  // Return to title cleans entities
  returnToTitle(state);
  assert.equal(state.phase, 'title');
  assert.equal(state.enemies.length, 0);
});

test('analog joystick vector math enforces circular clamping, deadzone, and proportional rover movement', async () => {
  const { computeJoystickVector } = await import('./joystick.js');

  // Inside deadzone returns zero movement
  const idle = computeJoystickVector(2, 2, 40, 0.15);
  assert.equal(idle.active, false);
  assert.equal(idle.x, 0);
  assert.equal(idle.y, 0);

  // Beyond maxRadius clamps cleanly to unit circle and knob radius
  const fullDiag = computeJoystickVector(100, 100, 40, 0.14);
  assert.equal(fullDiag.active, true);
  assert.ok(Math.abs(Math.hypot(fullDiag.x, fullDiag.y) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(fullDiag.knobX, fullDiag.knobY) - 40) < 1e-6);

  // Proportional partial tilt produces slower speed than full tilt
  const half = computeJoystickVector(22, 0, 40, 0.14);
  assert.equal(half.active, true);
  assert.ok(half.x > 0.3 && half.x < 0.7);

  const slowState = createGameState({ seed: 21 });
  const fastState = createGameState({ seed: 21 });
  startRun(slowState, 'standard');
  startRun(fastState, 'standard');
  const startX = slowState.player.x;

  for (let i = 0; i < 8; i++) {
    stepSimulation(slowState, 0.02, { moveX: half.x, moveY: 0 });
    stepSimulation(fastState, 0.02, { moveX: 1, moveY: 0 });
  }
  assert.ok(slowState.player.x > startX + 3, 'partial joystick tilt moves rover forward');
  assert.ok(fastState.player.x > slowState.player.x + 4, 'full joystick tilt moves faster than partial tilt');
});
