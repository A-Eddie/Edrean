import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SANTA_INTERVAL_MS,
  SANTA_IMAGE_SRC,
  resolveInitialFestiveMode,
  createSantaScheduler,
  getTimeOfDayGreeting,
  formatFestiveGreeting,
  createSnowfield,
  stepSnowfield,
} from './festive.js';

test('resolveInitialFestiveMode defaults to festive on and respects saved off preference', () => {
  assert.equal(resolveInitialFestiveMode(null), 'on');
  assert.equal(resolveInitialFestiveMode(undefined), 'on');
  assert.equal(resolveInitialFestiveMode('on'), 'on');
  assert.equal(resolveInitialFestiveMode('off'), 'off');
});

test('formatFestiveGreeting appends Season\'s Greetings cleanly when festive mode is active', () => {
  assert.equal(getTimeOfDayGreeting(9), 'Good morning.');
  assert.equal(getTimeOfDayGreeting(15), 'Good afternoon.');
  assert.equal(getTimeOfDayGreeting(20), 'Good evening.');
  assert.equal(getTimeOfDayGreeting(2), 'Good night.');

  assert.equal(formatFestiveGreeting(9, true), "Good morning · Season's Greetings.");
  assert.equal(formatFestiveGreeting(20, true), "Good evening · Season's Greetings.");
  assert.equal(formatFestiveGreeting(20, false), 'Good evening.');
});

test('snowfield creates finite snowflakes and wraps smoothly within viewport bounds', () => {
  let seed = 0.25;
  const deterministicRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const flakes = createSnowfield(30, 1200, 800, deterministicRng);
  assert.equal(flakes.length, 30);
  assert.ok(flakes.some((f) => f.kind === 'snow'));
  assert.ok(flakes.some((f) => f.kind === 'gold'));

  // Force one flake past bottom edge to verify seamless wrap-around
  flakes[0].y = 809;
  stepSnowfield(flakes, 0.04, 1.5, 1200, 800);
  assert.equal(flakes[0].y, -8);

  for (const flake of flakes) {
    assert.ok(Number.isFinite(flake.x));
    assert.ok(Number.isFinite(flake.y));
    assert.ok(flake.x >= -10 && flake.x <= 1210);
    assert.ok(flake.y >= -10 && flake.y <= 810);
  }
});

test('Santa flyby scheduler runs every 60 seconds and stops cleanly when disabled', () => {
  assert.equal(SANTA_INTERVAL_MS, 60_000);
  assert.ok(SANTA_IMAGE_SRC.startsWith('/src/assets/images/festive_santa_sleigh_'));

  let timeoutFn = null;
  let intervalFn = null;
  let recordedIntervalMs = 0;
  let clearedTimeout = false;
  let clearedInterval = false;
  let appearances = 0;

  const scheduler = createSantaScheduler(
    () => {
      appearances += 1;
    },
    {
      intervalMs: SANTA_INTERVAL_MS,
      initialDelayMs: 4500,
      setTimeoutFn: (fn) => {
        timeoutFn = fn;
        return 101;
      },
      clearTimeoutFn: (id) => {
        if (id === 101) clearedTimeout = true;
      },
      setIntervalFn: (fn, ms) => {
        intervalFn = fn;
        recordedIntervalMs = ms;
        return 202;
      },
      clearIntervalFn: (id) => {
        if (id === 202) clearedInterval = true;
      },
    }
  );

  scheduler.start();
  assert.equal(scheduler.isRunning(), true);
  assert.equal(recordedIntervalMs, 60_000);

  timeoutFn();
  assert.equal(appearances, 1);

  intervalFn();
  intervalFn();
  assert.equal(appearances, 3);

  scheduler.stop();
  assert.equal(scheduler.isRunning(), false);
  assert.equal(clearedInterval, true);

  // Stopping prevents any stray callback from firing
  intervalFn();
  assert.equal(appearances, 3);
  void clearedTimeout;
});
