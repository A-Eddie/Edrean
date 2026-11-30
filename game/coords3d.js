// Circuit Breaker — Pure 2D simulation <-> 3D robotics bay coordinate mapping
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
