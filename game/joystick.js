// Circuit Breaker — Pure 360-Degree Analog Joystick Vector Math
// Zero DOM dependencies so it runs deterministically in both browsers and Node unit tests.

export function computeJoystickVector(dx, dy, maxRadius, deadzone = 0.14) {
  const safeMax = Math.max(1, Number.isFinite(maxRadius) ? maxRadius : 1);
  const safeDz = Math.min(0.6, Math.max(0, Number.isFinite(deadzone) ? deadzone : 0.14));
  const rawX = Number.isFinite(dx) ? dx : 0;
  const rawY = Number.isFinite(dy) ? dy : 0;

  const dist = Math.hypot(rawX, rawY);
  if (dist <= 0.0001) {
    return { x: 0, y: 0, magnitude: 0, knobX: 0, knobY: 0, active: false };
  }

  const clampedDist = Math.min(dist, safeMax);
  const dirX = rawX / dist;
  const dirY = rawY / dist;
  const knobX = dirX * clampedDist;
  const knobY = dirY * clampedDist;
  const rawNorm = clampedDist / safeMax;

  if (rawNorm <= safeDz) {
    return { x: 0, y: 0, magnitude: 0, knobX, knobY, active: false };
  }

  // Smoothly remap [deadzone..1] -> [0..1] for fine micro-dodging and full-tilt sprinting
  const magnitude = Math.min(1, (rawNorm - safeDz) / (1 - safeDz));
  return {
    x: dirX * magnitude,
    y: dirY * magnitude,
    magnitude,
    knobX,
    knobY,
    active: true,
  };
}
