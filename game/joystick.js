// Circuit Breaker — Pure 360-Degree Analog Joystick & Gamepad Input Math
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

function isBtnPressed(buttons, idx, threshold = 0.35) {
  const btn = buttons?.[idx];
  if (!btn) return false;
  if (typeof btn === 'number') return btn >= threshold;
  return Boolean(btn.pressed) || (Number.isFinite(btn.value) && btn.value >= threshold);
}

/**
 * Normalizes a standard W3C Gamepad snapshot (Xbox, PlayStation, Bluetooth phone/tablet controllers)
 * into Circuit Breaker's movement, twin-stick aiming, firing, dash, weapon-cycle, and pause intents.
 */
export function computeGamepadInput(gamepad, deadzone = 0.18) {
  if (!gamepad || !gamepad.connected) {
    return {
      connected: false,
      active: false,
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      fireHeld: false,
      dashHeld: false,
      weaponNextHeld: false,
      pauseHeld: false,
      startHeld: false,
    };
  }

  const axes = gamepad.axes || [];
  const buttons = gamepad.buttons || [];

  // Left stick + D-pad fallback (buttons 12=Up, 13=Down, 14=Left, 15=Right)
  const leftStick = computeJoystickVector(axes[0] || 0, axes[1] || 0, 1, deadzone);
  let moveX = leftStick.x;
  let moveY = leftStick.y;
  if (!leftStick.active) {
    const dLeft = isBtnPressed(buttons, 14) ? -1 : 0;
    const dRight = isBtnPressed(buttons, 15) ? 1 : 0;
    const dUp = isBtnPressed(buttons, 12) ? -1 : 0;
    const dDown = isBtnPressed(buttons, 13) ? 1 : 0;
    const dLen = Math.hypot(dLeft + dRight, dUp + dDown);
    if (dLen > 0) {
      moveX = (dLeft + dRight) / dLen;
      moveY = (dUp + dDown) / dLen;
    }
  }

  // Right stick twin-stick aiming
  const rightStick = computeJoystickVector(axes[2] || 0, axes[3] || 0, 1, deadzone + 0.04);

  const fireHeld =
    isBtnPressed(buttons, 7, 0.25) || // RT / R2
    isBtnPressed(buttons, 0) ||       // A / Cross
    isBtnPressed(buttons, 2);         // X / Square
  const dashHeld =
    isBtnPressed(buttons, 4) ||       // LB / L1
    isBtnPressed(buttons, 6, 0.35) || // LT / L2
    isBtnPressed(buttons, 1);         // B / Circle
  const weaponNextHeld =
    isBtnPressed(buttons, 5) ||       // RB / R1
    isBtnPressed(buttons, 3);         // Y / Triangle
  const pauseHeld = isBtnPressed(buttons, 9); // Start / Options
  const startHeld = isBtnPressed(buttons, 0) || pauseHeld;

  const active =
    Math.hypot(moveX, moveY) > 0.01 ||
    rightStick.active ||
    fireHeld ||
    dashHeld ||
    weaponNextHeld ||
    pauseHeld;

  return {
    connected: true,
    active,
    moveX,
    moveY,
    aimX: rightStick.x,
    aimY: rightStick.y,
    aimActive: rightStick.active,
    fireHeld,
    dashHeld,
    weaponNextHeld,
    pauseHeld,
    startHeld,
  };
}
