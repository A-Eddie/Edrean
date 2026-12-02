import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveInitialFestiveMode,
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
