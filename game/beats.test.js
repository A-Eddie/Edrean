import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEAT_TRACKS,
  BEAT_TRACK_ORDER,
  DEFAULT_BEAT_TRACK,
  getBeatTrack,
  getNextBeatTrackId,
  midiToFreq,
  getStepDurationSeconds,
  getBeatLayerState,
} from './beats.js';
import { WORLD_W, WORLD_H } from './engine.js';
import { WORLD_SCALE, world2DTo3D, world3DTo2D, simAngleToYaw } from './coords3d.js';

test('trending beat tracks expose valid 32-step patterns and cycle cleanly', () => {
  assert.deepEqual(BEAT_TRACK_ORDER, ['afro', 'phonk', 'synth', 'off']);
  assert.equal(getBeatTrack('unknown').id, DEFAULT_BEAT_TRACK);

  for (const id of ['afro', 'phonk', 'synth']) {
    const track = BEAT_TRACKS[id];
    assert.ok(track.bpm >= 100 && track.bpm <= 150, `${id} BPM should sit in modern groove range`);
    assert.equal(track.kick.length, 32, `${id} kick pattern must be 32 steps`);
    assert.equal(track.hat.length, 32, `${id} hat pattern must be 32 steps`);
    assert.ok(track.kick.some((v) => v > 0), `${id} should have kick hits`);
  }

  // Verify cycling wraps seamlessly
  assert.equal(getNextBeatTrackId('afro'), 'phonk');
  assert.equal(getNextBeatTrackId('phonk'), 'synth');
  assert.equal(getNextBeatTrackId('synth'), 'off');
  assert.equal(getNextBeatTrackId('off'), 'afro');
});

test('beat sequencer math converts MIDI notes, tempos, and dynamic game layers accurately', () => {
  assert.ok(Math.abs(midiToFreq(69) - 440) < 0.001, 'MIDI 69 should equal A4 (440 Hz)');
  assert.ok(Math.abs(midiToFreq(57) - 220) < 0.001, 'MIDI 57 should equal A3 (220 Hz)');
  assert.ok(Math.abs(getStepDurationSeconds(120) - 0.125) < 0.0001, '120 BPM 16th note = 0.125s');

  // Title phase plays mellow filtered groove; paused/gameover silence beat loop
  const titleLayer = getBeatLayerState('title', 1, 1);
  assert.equal(titleLayer.active, true);
  assert.equal(titleLayer.dropDrums, false);

  const pausedLayer = getBeatLayerState('paused', 3, 4);
  assert.equal(pausedLayer.active, false);
  assert.equal(pausedLayer.gain, 0);

  const gameoverLayer = getBeatLayerState('gameover', 5, 5);
  assert.equal(gameoverLayer.active, false);

  // Active play opens filter and unlocks extra hi-hats & lead hook on higher waves/combos
  const w1 = getBeatLayerState('playing', 1, 1);
  const w4 = getBeatLayerState('playing', 4, 4);
  assert.equal(w1.active, true);
  assert.equal(w1.dropDrums, true);
  assert.equal(w4.extraHats, true);
  assert.equal(w4.leadBoost, true);
  assert.ok(w4.filterHz > w1.filterHz, 'Higher waves & combo should open music lowpass filter');
});

test('2D simulation <-> 3D robotics bay coordinate projection round-trips cleanly', () => {
  const center = world2DTo3D(WORLD_W * 0.5, WORLD_H * 0.5, 0.75);
  assert.equal(center.x, 0);
  assert.equal(center.y, 0.75);
  assert.equal(center.z, 0);

  const samplePoints = [
    [0, 0],
    [WORLD_W, WORLD_H],
    [215.5, 412.25],
    [760, 88],
  ];
  for (const [x, y] of samplePoints) {
    const p3 = world2DTo3D(x, y);
    const back = world3DTo2D(p3.x, p3.z);
    assert.ok(Math.abs(back.x - x) < 1e-6, `round-trip X mismatch for ${x}`);
    assert.ok(Math.abs(back.y - y) < 1e-6, `round-trip Y mismatch for ${y}`);
  }

  // Local +X rotated by simAngleToYaw(angle) around +Y must match (cos(angle), 0, sin(angle))
  for (const angle of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 3, Math.PI]) {
    const yaw = simAngleToYaw(angle);
    // Right-handed Y-rotation of (1, 0, 0) is (cos(yaw), 0, -sin(yaw))
    const dirX = Math.cos(yaw);
    const dirZ = -Math.sin(yaw);
    assert.ok(Math.abs(dirX - Math.cos(angle)) < 1e-6);
    assert.ok(Math.abs(dirZ - Math.sin(angle)) < 1e-6);
  }
  assert.ok(WORLD_SCALE > 0);
});
