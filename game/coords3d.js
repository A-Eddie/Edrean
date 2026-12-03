// Circuit Breaker — Pure 2D simulation <-> 3D robotics bay coordinate mapping & adaptive camera framing
// Kept zero-DOM and zero-Three.js so it can be deterministically unit-tested in Node.

import { WORLD_W, WORLD_H, ARENA_PAD } from './engine.js';

// 900x540 sim arena -> 36m x 21.6m 3D test bay centered at (0, 0, 0)
export const WORLD_SCALE = 1 / 25;
export const ARENA_W_3D = WORLD_W * WORLD_SCALE;
export const ARENA_D_3D = WORLD_H * WORLD_SCALE;
export const ARENA_PAD_3D = ARENA_PAD * WORLD_SCALE;
export const PLAY_W_3D = (WORLD_W - ARENA_PAD * 2) * WORLD_SCALE;
export const PLAY_D_3D = (WORLD_H - ARENA_PAD * 2) * WORLD_SCALE;

export function world2DTo3D(x, y, yHeight = 0) {
  return {
    x: (x - WORLD_W * 0.5) * WORLD_SCALE,
    y: yHeight,
    z: (y - WORLD_H * 0.5) * WORLD_SCALE,
  };
}

export function world3DTo2D(wx, wz) {
  return {
    x: wx / WORLD_SCALE + WORLD_W * 0.5,
    y: wz / WORLD_SCALE + WORLD_H * 0.5,
  };
}

// In 2D sim, angle=0 points +X and angle=+PI/2 points +Y (which maps to +Z in 3D).
// In Three.js right-handed space, rotating local +X around +Y by -angle yields (cos(angle), 0, sin(angle)).
export function simAngleToYaw(angle) {
  return -(Number(angle) || 0);
}

/**
 * Computes responsive 3D camera framing for any device aspect ratio:
 * - Narrow portrait phones (e.g. 360x780, 390x844 -> aspect ~0.46)
 * - Portrait tablets & foldables (e.g. 768x1024 -> aspect ~0.75)
 * - Standard tablets & desktops (e.g. 1024x768, 1440x900 -> aspect 1.33-1.6)
 * - Wide phone landscape & ultrawide monitors (e.g. 844x390, 2560x1080 -> aspect 2.16-2.4)
 */
export function computeAdaptiveCameraPose(aspect, mapId = 'bay', phase = 'playing') {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? Math.max(0.4, Math.min(2.6, aspect)) : 1.6;
  const isNairobi = mapId === 'nairobi';
  const isPortrait = safeAspect < 1.05;
  const isUltrawide = safeAspect > 1.92;

  // Smoothly pull camera back & widen vertical FOV on narrow portrait viewports so full arena width stays visible
  let narrowScale = 1.0;
  let fovBoost = 0;
  if (isPortrait) {
    // At aspect 0.46 (iPhone portrait): narrowScale ~ 1.98, fovBoost ~ 10.5 deg -> full arena width fits cleanly
    // At aspect 0.75 (iPad portrait):   narrowScale ~ 1.38, fovBoost ~ 5.0 deg
    const tightness = (1.05 - safeAspect) / (1.05 - 0.42);
    narrowScale = 1 + Math.min(1.08, Math.pow(tightness, 0.94) * 1.02);
    fovBoost = Math.min(11.5, tightness * 10.6);
  } else if (isUltrawide) {
    // On short landscape phones (844x390) & ultrawide displays, keep crisp scale while showing the skyline
    const wideExcess = Math.min(1, (safeAspect - 1.92) / 0.6);
    narrowScale = 1 - wideExcess * 0.06;
    fovBoost = -wideExcess * 1.2;
  }

  if (phase === 'title') {
    if (isNairobi) {
      // Hero low-angle vista framing full KICC revolving crown & helipad, Britam spire, Times Tower, Expressway & sunset Ngong Hills
      return {
        fov: Math.min(58, 50 + fovBoost * 0.65),
        narrowScale,
        orbitRadius: 4.8 * (isPortrait ? 0.72 : 1.0),
        baseX: isPortrait ? -1.2 : -3.8,
        baseY: (isPortrait ? 8.2 : 7.0) * Math.min(1.36, narrowScale),
        baseZ: (isPortrait ? 21.8 : 20.6) * Math.min(1.42, narrowScale),
        lookX: isPortrait ? 0.5 : 1.4,
        lookY: isPortrait ? 8.4 : 8.6,
        lookZ: -14.5,
      };
    }
    return {
      fov: Math.min(54, 43 + fovBoost * 0.7),
      narrowScale,
      orbitRadius: 17.4 * Math.min(1.35, narrowScale),
      baseX: isPortrait ? -1.6 : -3.6,
      baseY: 10.4 * Math.min(1.42, narrowScale),
      baseZ: 9.6 * Math.min(1.35, narrowScale),
      lookX: isPortrait ? -0.8 : -2.2,
      lookY: 1.0,
      lookZ: -1.0,
    };
  }

  // Active gameplay camera: full visibility of playable zone + clear Expressway signboard & Nairobi CBD skyline
  const baseHeight = (isNairobi ? 15.2 : 16.0) * narrowScale;
  const baseBack = (isNairobi ? 19.8 : 16.6) * narrowScale;
  const lookY = isNairobi ? (isPortrait ? 1.15 : 0.72) : 0.65;
  const lookZOffset = isNairobi ? (isPortrait ? -2.4 : -1.8) : -1.2;
  const baseFov = (isNairobi ? 45.0 : 43.0) + fovBoost;

  return {
    fov: Math.max(40, Math.min(57, baseFov)),
    dashFov: Math.max(43, Math.min(60, baseFov + 3.2)),
    narrowScale,
    height: baseHeight,
    back: baseBack,
    lookY,
    lookZOffset,
    followScaleX: isPortrait ? 0.36 : 0.36,
    followScaleZ: isPortrait ? 0.32 : 0.32,
  };
}
