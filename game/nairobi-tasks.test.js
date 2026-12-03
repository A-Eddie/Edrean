import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAPS,
  NAIROBI_OPERATIONS,
  createGameState,
  selectMap,
  startRun,
  stepSimulation,
  formatTaskProgressLabel,
  getTaskFraction,
} from './engine.js';
import { computeAdaptiveCameraPose } from './coords3d.js';
import { computeGamepadInput } from './joystick.js';

test('Nairobi City theater can be selected and initializes OP 01 Capture Relay task', () => {
  const state = createGameState({ seed: 42 });
  assert.equal(state.mapId, 'bay');
  assert.equal(selectMap(state, 'nairobi'), 'nairobi');
  assert.equal(state.mapId, 'nairobi');
  assert.ok(MAPS.nairobi);
  assert.equal(NAIROBI_OPERATIONS.length, 5);

  startRun(state, 'standard', 'nairobi');
  assert.equal(state.phase, 'playing');
  assert.equal(state.wave, 1);
  assert.ok(state.activeTask);
  assert.equal(state.activeTask.code, 'OP 01');
  assert.equal(state.activeTask.kind, 'capture');
  assert.equal(state.activeTask.district, 'KICC PLAZA');
  assert.ok(state.activeTask.zone);
});

test('OP 01: Holding inside KICC Relay capture zone progresses to 100%, awards bonus, and advances to OP 02', () => {
  const state = createGameState({ seed: 101, mapId: 'nairobi' });
  startRun(state, 'standard', 'nairobi');

  const zone = state.activeTask.zone;
  state.player.x = zone.x;
  state.player.y = zone.y;

  // Step 3 seconds inside capture zone (keep enemies cleared so player stays safe)
  for (let i = 0; i < 60; i++) {
    state.enemies = [];
    stepSimulation(state, 0.05, {});
  }
  assert.ok(state.activeTask.progress > 2.5, 'capture progress should advance while inside zone');
  assert.ok(getTaskFraction(state.activeTask) > 0.35);
  assert.match(formatTaskProgressLabel(state.activeTask), /CAPTURING/);

  // Complete capture (~6.5s total)
  let sawTaskComplete = false;
  for (let i = 0; i < 100; i++) {
    state.enemies = [];
    const events = stepSimulation(state, 0.05, {});
    if (events.some((e) => e.type === 'task_complete')) {
      sawTaskComplete = true;
      break;
    }
  }

  assert.equal(sawTaskComplete, true, 'completing OP 01 must emit task_complete');
  assert.equal(state.tasksCompleted, 1);
  assert.equal(state.wave, 2);
  assert.equal(state.activeTask.code, 'OP 02');
  assert.equal(state.activeTask.kind, 'destroy');
  assert.equal(state.activeTask.targets.length, 3);
  assert.ok(state.score >= 450);
});

test('OP 02: Shooting Signal Jammer towers destroys all 3 and advances to OP 03 Warhead Intercept', () => {
  const state = createGameState({ seed: 202, mapId: 'nairobi' });
  startRun(state, 'standard', 'nairobi');

  // Complete OP 01 quickly
  state.activeTask.progress = state.activeTask.goal;
  stepSimulation(state, 0.05, {});
  assert.equal(state.wave, 2);
  assert.equal(state.activeTask.kind, 'destroy');

  // Position player next to each jammer and fire Rail Piercer bolts to demolish all 3
  state.player.weaponId = 'rail';
  let sawDestroyed = 0;
  let sawComplete = false;
  for (const tgt of [...state.activeTask.targets]) {
    state.player.x = tgt.x - 45;
    state.player.y = tgt.y;
    state.player.energy = 100;
    for (let step = 0; step < 80; step++) {
      state.enemies = [];
      state.player.energy = 100;
      const events = stepSimulation(state, 0.05, {
        pointerActive: true,
        pointerX: tgt.x,
        pointerY: tgt.y,
        fireHeld: true,
      });
      sawDestroyed += events.filter((e) => e.type === 'task_target_destroyed').length;
      if (events.some((e) => e.type === 'task_complete')) {
        sawComplete = true;
        break;
      }
      if (tgt.destroyed) break;
    }
  }

  assert.equal(sawDestroyed, 3, 'all 3 signal jammer pylons should be destroyed');
  assert.equal(sawComplete, true, 'destroying all jammers completes OP 02');
  assert.equal(state.wave, 3);
  assert.equal(state.activeTask.code, 'OP 03');
  assert.equal(state.activeTask.kind, 'collect');
  const warheads = state.pickups.filter((pk) => pk.kind === 'warhead');
  assert.equal(warheads.length, 4, 'OP 03 should deploy 4 warhead cores along the Expressway');
});

test('OP 03 -> OP 04 -> OP 05: Warhead intercept, Siege Turret firing, and Nairobi Liberation Victory', () => {
  const state = createGameState({ seed: 303, mapId: 'nairobi' });
  startRun(state, 'standard', 'nairobi');

  // Fast-forward OP 01 & OP 02 to reach OP 03
  state.activeTask.progress = state.activeTask.goal;
  stepSimulation(state, 0.05, {});
  state.activeTask.progress = state.activeTask.goal;
  stepSimulation(state, 0.05, {});
  assert.equal(state.wave, 3);

  // Collect all 4 warhead pickups by moving rover over each
  const warheads = state.pickups.filter((pk) => pk.kind === 'warhead');
  for (const wh of warheads) {
    state.player.x = wh.x;
    state.player.y = wh.y;
    state.enemies = [];
    stepSimulation(state, 0.05, {});
  }
  assert.equal(state.wave, 4, 'collecting all 4 warheads should advance to OP 04');
  assert.equal(state.activeTask.code, 'OP 04');
  assert.equal(state.activeTask.targets.length, 4);
  assert.equal(state.activeTask.targets[0].fires, true);

  // Verify OP 04 Siege Turrets telegraph & fire plasma bolts after wave grace expires
  let turretFired = false;
  for (let i = 0; i < 120; i++) {
    state.enemies = [];
    const events = stepSimulation(state, 0.05, {});
    if (events.some((e) => e.type === 'enemy_fire')) {
      turretFired = true;
      break;
    }
  }
  assert.equal(turretFired, true, 'OP 04 siege turrets should fire plasma bolts');

  // Complete OP 04 -> enters OP 05 (Nairobi Command Citadels)
  state.activeTask.progress = state.activeTask.goal;
  stepSimulation(state, 0.05, {});
  assert.equal(state.wave, 5);
  assert.equal(state.activeTask.code, 'OP 05');
  assert.equal(state.activeTask.targets.length, 3);

  // Complete OP 05 -> Victory!
  state.activeTask.progress = state.activeTask.goal;
  const endEvents = stepSimulation(state, 0.05, {});
  assert.ok(endEvents.some((e) => e.type === 'victory'));
  assert.equal(state.phase, 'gameover');
  assert.equal(state.outcome, 'victory');
  assert.equal(state.endSnapshot.mapId, 'nairobi');
  assert.equal(state.endSnapshot.tasksCompleted, 5);
});

test('computeAdaptiveCameraPose pulls camera back and widens FOV on portrait phones & tablets while staying crisp on desktop and landscape phones', () => {
  const desktop = computeAdaptiveCameraPose(1440 / 900, 'nairobi', 'playing');
  const tabletPortrait = computeAdaptiveCameraPose(768 / 1024, 'nairobi', 'playing');
  const phonePortrait = computeAdaptiveCameraPose(390 / 844, 'nairobi', 'playing');
  const phoneLandscape = computeAdaptiveCameraPose(844 / 390, 'nairobi', 'playing');

  assert.ok(phonePortrait.narrowScale > tabletPortrait.narrowScale, 'portrait phone pulls back further than portrait tablet');
  assert.ok(tabletPortrait.narrowScale > desktop.narrowScale, 'portrait tablet pulls back further than desktop');
  assert.ok(phonePortrait.fov > desktop.fov, 'portrait phone widens vertical FOV to keep full playfield visible');
  assert.ok(phoneLandscape.height < desktop.height, 'short landscape phone steps closer so actors stay clear');
  assert.ok(phonePortrait.dashFov > phonePortrait.fov);

  const titleDesktop = computeAdaptiveCameraPose(1440 / 900, 'nairobi', 'title');
  const titlePhone = computeAdaptiveCameraPose(390 / 844, 'nairobi', 'title');
  assert.ok(Number.isFinite(titleDesktop.baseZ) && Number.isFinite(titlePhone.baseZ));
  assert.ok(titlePhone.baseZ > titleDesktop.baseZ, 'title camera pulls back on portrait phone to frame KICC & Britam skyline');
});

test('computeGamepadInput normalizes twin sticks, D-pad fallback, and fire/dash/weapon/pause buttons', () => {
  const disconnected = computeGamepadInput(null);
  assert.equal(disconnected.connected, false);
  assert.equal(disconnected.active, false);

  // Deadzone suppresses stick drift
  const drifting = computeGamepadInput({
    connected: true,
    axes: [0.05, -0.04, 0.02, 0.01],
    buttons: [],
  });
  assert.equal(drifting.connected, true);
  assert.equal(drifting.active, false);
  assert.equal(drifting.moveX, 0);

  // Active twin-stick + RT fire + LB dash + RB weapon switch
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[7] = { pressed: true, value: 0.9 };
  buttons[4] = { pressed: true, value: 1 };
  buttons[5] = { pressed: true, value: 1 };
  const active = computeGamepadInput({
    connected: true,
    axes: [0.85, 0, 0, -0.92],
    buttons,
  });
  assert.equal(active.active, true);
  assert.ok(active.moveX > 0.7);
  assert.equal(active.aimActive, true);
  assert.ok(active.aimY < -0.7);
  assert.equal(active.fireHeld, true);
  assert.equal(active.dashHeld, true);
  assert.equal(active.weaponNextHeld, true);
});

