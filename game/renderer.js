// Circuit Breaker — Real-World Robotics Testing Bay Canvas2D Renderer
// Combines photorealistic overhead studio sprites & concrete bay photography with dynamic lighting,
// grounded drop shadows, persistent tire tread & blast scorch decals, incandescent tracers, and smoke.

import { WORLD_W, WORLD_H, ARENA_PAD, MAX_PARTICLES, MAX_FLOATING_TEXTS, ENEMY_SPECS } from './engine.js';
import { getGameAssets, preloadGameAssets } from './assets.js';

const PALETTE = {
  bgDeep: '#101419',
  bgMid: '#181E26',
  arenaBorder: 'rgba(233, 180, 76, 0.62)',
  arenaBorderInner: 'rgba(244, 239, 233, 0.14)',
  ink: '#F4EFE9',
  copper: '#D67A4B',
  emerald: '#38B288',
  amber: '#E9B44C',
  crimson: '#DF4F4F',
  steel: '#6E8BA8',
  outline: '#0A0E14',
};

let cachedBackdropCanvas = null;
let cachedBackdropHasPhoto = false;
let decalCanvas = null;
let decalCtx = null;
let lastDecalRunTime = 999;
let lastRoverTrackX = -1;
let lastRoverTrackY = -1;
const scorchedEnemyIds = new Set();

function ensureDecalLayer() {
  if (decalCanvas || typeof document === 'undefined') return;
  decalCanvas = document.createElement('canvas');
  decalCanvas.width = WORLD_W;
  decalCanvas.height = WORLD_H;
  decalCtx = decalCanvas.getContext('2d');
}

function clearDecals() {
  if (!decalCtx) return;
  decalCtx.clearRect(0, 0, WORLD_W, WORLD_H);
  scorchedEnemyIds.clear();
  lastRoverTrackX = -1;
  lastRoverTrackY = -1;
}

function stampTireTrack(x, y, angle, halfTrackOffset = 11) {
  if (!decalCtx) return;
  decalCtx.save();
  decalCtx.translate(x, y);
  decalCtx.rotate(angle);
  decalCtx.fillStyle = 'rgba(8, 10, 12, 0.14)';
  decalCtx.fillRect(-3.5, -halfTrackOffset - 2, 7, 4.2);
  decalCtx.fillRect(-3.5, halfTrackOffset - 2.2, 7, 4.2);
  decalCtx.restore();
}

function stampBlastScorch(x, y, radius = 24) {
  if (!decalCtx) return;
  decalCtx.save();
  const grad = decalCtx.createRadialGradient(x, y, 2, x, y, radius);
  grad.addColorStop(0, 'rgba(6, 7, 9, 0.62)');
  grad.addColorStop(0.45, 'rgba(18, 14, 12, 0.34)');
  grad.addColorStop(0.8, 'rgba(42, 24, 14, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  decalCtx.fillStyle = grad;
  decalCtx.beginPath();
  decalCtx.arc(x, y, radius, 0, Math.PI * 2);
  decalCtx.fill();

  // Tiny scattered dark metal soot specks
  decalCtx.fillStyle = 'rgba(10, 12, 14, 0.42)';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (x % 3);
    const d = radius * (0.35 + ((i * 19) % 10) * 0.045);
    decalCtx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.2, 2.2);
  }
  decalCtx.restore();
}

function getStaticBackdropCanvas() {
  const assets = getGameAssets();
  const hasPhoto = Boolean(assets.floor);
  if (cachedBackdropCanvas && cachedBackdropHasPhoto === hasPhoto) {
    return cachedBackdropCanvas;
  }
  if (typeof document === 'undefined') return null;

  const off = document.createElement('canvas');
  off.width = WORLD_W;
  off.height = WORLD_H;
  const octx = off.getContext('2d');
  if (!octx) return null;

  if (hasPhoto) {
    // Cover-fit real overhead robotics test bay concrete photograph
    const img = assets.floor;
    const scale = Math.max(WORLD_W / img.width, WORLD_H / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (WORLD_W - drawW) * 0.5;
    const dy = (WORLD_H - drawH) * 0.5;
    octx.drawImage(img, dx, dy, drawW, drawH);

    // Subtle tonal balancing scrim so projectiles & telegraphs maintain crisp contrast over concrete
    const scrim = octx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.48,
      90,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.65
    );
    scrim.addColorStop(0, 'rgba(10, 14, 18, 0.14)');
    scrim.addColorStop(0.65, 'rgba(10, 14, 18, 0.32)');
    scrim.addColorStop(1, 'rgba(6, 9, 13, 0.68)');
    octx.fillStyle = scrim;
    octx.fillRect(0, 0, WORLD_W, WORLD_H);
  } else {
    const grad = octx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.48,
      60,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.72
    );
    grad.addColorStop(0, PALETTE.bgMid);
    grad.addColorStop(1, PALETTE.bgDeep);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // Subtle physical bay calibration markings along ARENA_PAD boundary
  const left = ARENA_PAD;
  const right = WORLD_W - ARENA_PAD;
  const top = ARENA_PAD;
  const bottom = WORLD_H - ARENA_PAD;

  octx.strokeStyle = 'rgba(233, 180, 76, 0.24)';
  octx.lineWidth = 1.5;
  octx.strokeRect(left, top, right - left, bottom - top);

  const cornerLen = 24;
  octx.strokeStyle = PALETTE.arenaBorder;
  octx.lineWidth = 2.5;
  octx.beginPath();
  octx.moveTo(left, top + cornerLen);
  octx.lineTo(left, top);
  octx.lineTo(left + cornerLen, top);
  octx.moveTo(right - cornerLen, top);
  octx.lineTo(right, top);
  octx.lineTo(right, top + cornerLen);
  octx.moveTo(right, bottom - cornerLen);
  octx.lineTo(right, bottom);
  octx.lineTo(right - cornerLen, bottom);
  octx.moveTo(left + cornerLen, bottom);
  octx.lineTo(left, bottom);
  octx.lineTo(left, bottom - cornerLen);
  octx.stroke();

  cachedBackdropCanvas = off;
  cachedBackdropHasPhoto = hasPhoto;
  return cachedBackdropCanvas;
}

function drawPolygon(ctx, cx, cy, sides, radius, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawFloorAndDecals(ctx, state) {
  const staticBg = getStaticBackdropCanvas();
  if (staticBg) {
    ctx.drawImage(staticBg, 0, 0);
  } else {
    ctx.fillStyle = PALETTE.bgDeep;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  ensureDecalLayer();
  if (state.phase === 'title') {
    if (lastDecalRunTime !== -1) {
      clearDecals();
      lastDecalRunTime = -1;
    }
  } else {
    if (state.runTime < lastDecalRunTime) {
      clearDecals();
    }
    lastDecalRunTime = state.runTime;

    // Stamp faint rubber tread tracks as rover rolls across concrete
    const p = state.player;
    const distFromLast =
      lastRoverTrackX < 0 ? 999 : Math.hypot(p.x - lastRoverTrackX, p.y - lastRoverTrackY);
    if (distFromLast >= 13 && p.dashTimer <= 0) {
      const moveAngle = Math.hypot(p.vx, p.vy) > 15 ? Math.atan2(p.vy, p.vx) : p.aimAngle;
      stampTireTrack(p.x, p.y, moveAngle, 12);
      lastRoverTrackX = p.x;
      lastRoverTrackY = p.y;
    }

    // Stamp blast scorch marks once per destroyed unit
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.state === 'dying' && !scorchedEnemyIds.has(e.id)) {
        scorchedEnemyIds.add(e.id);
        stampBlastScorch(e.x, e.y, e.radius * 1.45);
      }
    }

    if (decalCanvas) {
      ctx.drawImage(decalCanvas, 0, 0);
    }
  }

  // Subtle projected laser calibration ring on the test bay floor
  const cx = state.phase === 'title' ? WORLD_W * 0.65 : WORLD_W * 0.5;
  const cy = WORLD_H * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(233, 180, 76, 0.14)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, 142, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([7, 9]);
  ctx.rotate(state.time * 0.06);
  ctx.strokeStyle = 'rgba(244, 239, 233, 0.11)';
  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawRealisticSprite(ctx, spriteObj, x, y, angle, drawSize, scaleX, scaleY, flash) {
  // Grounded realistic overhead directional drop shadow (+5px X, +8px Y)
  ctx.save();
  ctx.translate(x + 5, y + 8);
  ctx.rotate(angle);
  ctx.scale(scaleX * 1.03, scaleY * 1.03);
  ctx.globalAlpha = 0.68;
  ctx.drawImage(spriteObj.shadow, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
  ctx.restore();

  // Main photorealistic overhead chassis
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(spriteObj.diffuse, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

  // Subtle physical metallic impact specular flash
  if (flash) {
    ctx.globalAlpha = 0.82;
    ctx.drawImage(spriteObj.flash, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const px = state.phase === 'title' ? WORLD_W * 0.65 : p.x;
  const py = state.phase === 'title' ? WORLD_H * 0.5 : p.y;
  const sprites = getGameAssets().sprites;
  const roverSprite = sprites.rover;
  const drawSize = p.radius * 3.1; // ~50px visual footprint matching rover chassis + barrel + treads

  // Kinetic overdrive dash ghost trail
  for (let i = 0; i < p.afterimages.length; i++) {
    const a = p.afterimages[i];
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.globalAlpha = Math.max(0, a.alpha * 0.35);
    if (roverSprite) {
      ctx.drawImage(roverSprite.diffuse, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    } else {
      ctx.fillStyle = PALETTE.emerald;
      drawPolygon(ctx, 0, 0, 8, p.radius - 1, Math.PI / 8);
      ctx.fill();
    }
    ctx.restore();
  }

  // Gaze-routed diegetic dash cooldown ring projected onto the floor around rover
  if (state.phase === 'playing' && p.dashCooldown > 0) {
    const readyFrac = 1 - Math.min(1, p.dashCooldown / 1.05);
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 239, 233, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, p.radius + 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.emerald;
    ctx.beginPath();
    ctx.arc(px, py, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + readyFrac * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Warm thruster exhaust glow behind rover when moving or dashing
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 25 || p.dashTimer > 0) {
    const flameLen = p.dashTimer > 0 ? 22 : 8 + (speed / 265) * 9;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.aimAngle);
    const glow = ctx.createRadialGradient(-p.radius - 4, 0, 1, -p.radius - 4, 0, flameLen + 8);
    glow.addColorStop(0, p.dashTimer > 0 ? 'rgba(130, 255, 214, 0.95)' : 'rgba(255, 206, 130, 0.9)');
    glow.addColorStop(0.5, p.dashTimer > 0 ? 'rgba(56, 178, 136, 0.45)' : 'rgba(214, 122, 75, 0.45)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-p.radius - 4, 0, flameLen + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Invulnerability flicker
  ctx.save();
  if (state.phase === 'playing' && p.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0 && p.dashTimer <= 0) {
    ctx.globalAlpha = 0.52;
  }

  // Recoil shift along barrel axis
  const rx = -Math.cos(p.aimAngle) * p.recoilOffset * 0.7;
  const ry = -Math.sin(p.aimAngle) * p.recoilOffset * 0.7;

  if (roverSprite) {
    drawRealisticSprite(ctx, roverSprite, px + rx, py + ry, p.aimAngle, drawSize, p.scaleX, p.scaleY, p.hitFlashTimer > 0);
  } else {
    // Graceful geometric fallback while studio photo finishes loading
    ctx.translate(px + rx, py + ry);
    ctx.rotate(p.aimAngle);
    ctx.scale(p.scaleX, p.scaleY);
    drawPolygon(ctx, 0, 0, 8, p.radius - 1, Math.PI / 8);
    ctx.fillStyle = p.hitFlashTimer > 0 ? '#FFFFFF' : '#D5CFC7';
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();

  // Dynamic real-world muzzle flash & floor light splash when firing
  if (state.phase === 'playing' && p.recoilOffset > 1.35) {
    const intensity = Math.min(1, p.recoilOffset / 5.5);
    const muzzleDist = p.radius + 13;
    const mx = px + Math.cos(p.aimAngle) * muzzleDist;
    const my = py + Math.sin(p.aimAngle) * muzzleDist;
    const flashColor =
      p.weaponId === 'rail'
        ? `rgba(110, 240, 200, ${0.75 * intensity})`
        : p.weaponId === 'scatter'
          ? `rgba(255, 208, 110, ${0.82 * intensity})`
          : `rgba(255, 180, 108, ${0.8 * intensity})`;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flashGrad = ctx.createRadialGradient(mx, my, 1, mx, my, 34 * intensity);
    flashGrad.addColorStop(0, `rgba(255, 253, 245, ${0.95 * intensity})`);
    flashGrad.addColorStop(0.32, flashColor);
    flashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(mx, my, 34 * intensity, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEnemyTelegraph(ctx, e) {
  if (e.state !== 'telegraph') return;

  if (e.type === 'sniper') {
    const spec = ENEMY_SPECS.sniper;
    const progress = 1 - Math.max(0, e.stateTimer / spec.telegraphDuration);
    const endX = e.x + Math.cos(e.aimAngle) * 560;
    const endY = e.y + Math.sin(e.aimAngle) * 560;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Soft crimson optical laser bloom
    ctx.strokeStyle = `rgba(223, 55, 55, ${0.22 + progress * 0.35})`;
    ctx.lineWidth = 5 + progress * 3;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Crisp laser sight core
    ctx.strokeStyle = `rgba(255, 190, 190, ${0.55 + progress * 0.45})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Optical lock-on ring around sniper lens
    ctx.strokeStyle = PALETTE.crimson;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 16 * (1 - progress) + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (e.type === 'charger') {
    const spec = ENEMY_SPECS.charger;
    const progress = 1 - Math.max(0, e.stateTimer / spec.telegraphDuration);
    const laneLen = 250;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.aimAngle);
    const laneGrad = ctx.createLinearGradient(0, 0, laneLen, 0);
    laneGrad.addColorStop(0, `rgba(233, 180, 76, ${0.22 + progress * 0.25})`);
    laneGrad.addColorStop(1, 'rgba(233, 180, 76, 0.02)');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, -e.radius * 0.82, laneLen, e.radius * 1.64);
    ctx.strokeStyle = `rgba(245, 196, 86, ${0.5 + progress * 0.48})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(0, -e.radius * 0.82, laneLen, e.radius * 1.64);
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function drawEnemyBody(ctx, e, isAmbient = false) {
  const sprites = getGameAssets().sprites;
  const spriteObj = sprites[e.type];
  const drawSize =
    e.type === 'warden'
      ? e.radius * 2.95
      : e.type === 'charger'
        ? e.radius * 2.95
        : e.type === 'sniper'
          ? e.radius * 2.95
          : e.radius * 3.05;

  ctx.save();

  // Spawn drop-in ring
  if (!isAmbient && e.spawnTimer > 0) {
    const frac = 1 - e.spawnTimer / 0.55;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + (1 - frac) * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.28 + frac * 0.72;
  }

  // KO topple/dissolve fade
  if (!isAmbient && e.state === 'dying') {
    const alpha = Math.max(0, e.dyingTimer / 0.32);
    ctx.globalAlpha = alpha;
  }

  const koScale = !isAmbient && e.state === 'dying' ? 0.65 + (e.dyingTimer / 0.32) * 0.35 : 1;
  const sx = (isAmbient ? 1 : e.scaleX) * koScale;
  const sy = (isAmbient ? 1 : e.scaleY) * koScale;
  const flash = !isAmbient && e.hitFlashTimer > 0;

  if (spriteObj) {
    drawRealisticSprite(ctx, spriteObj, e.x, e.y, e.facing, drawSize, sx, sy, flash);
  } else {
    // Crisp fallback silhouette while asset loads
    ctx.translate(e.x, e.y);
    ctx.rotate(e.facing);
    ctx.scale(sx, sy);
    ctx.fillStyle = flash ? '#FFFFFF' : e.color;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.2;
    drawPolygon(ctx, 0, 0, e.type === 'sniper' ? 3 : 6, e.radius, 0);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Compact physical LED health bar above damaged multi-HP units
  if (!isAmbient && e.state !== 'dying' && e.hp < e.maxHp && e.hp > 0) {
    const barW = Math.max(26, e.radius * 1.65);
    const barH = 4;
    const bx = e.x - barW * 0.5;
    const by = e.y - e.radius - 14;
    ctx.fillStyle = 'rgba(8, 11, 15, 0.84)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.fillStyle = e.color;
    ctx.fillRect(bx, by, barW * (e.hp / e.maxHp), barH);
  }
}

function drawPickups(ctx, state) {
  for (let i = 0; i < state.pickups.length; i++) {
    const pk = state.pickups[i];
    const pulse = 1 + Math.sin(pk.pulse) * 0.12;
    const blink = pk.life < 3 && Math.floor(state.time * 10) % 2 === 0 ? 0.45 : 1;

    ctx.save();
    ctx.translate(pk.x, pk.y);
    ctx.globalAlpha = blink;

    // Grounded floor light reflection cast by glowing hardware cell
    const floorGlow = ctx.createRadialGradient(0, 2, 2, 0, 2, pk.radius * 2.5 * pulse);
    if (pk.kind === 'repair') {
      floorGlow.addColorStop(0, 'rgba(56, 178, 136, 0.45)');
      floorGlow.addColorStop(1, 'rgba(56, 178, 136, 0)');
    } else {
      floorGlow.addColorStop(0, 'rgba(233, 180, 76, 0.48)');
      floorGlow.addColorStop(1, 'rgba(233, 180, 76, 0)');
    }
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.arc(0, 2, pk.radius * 2.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(2, 4, pk.radius * 0.95, pk.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pk.kind === 'repair') {
      // Machined aluminum & emerald repair canister
      const metalGrad = ctx.createLinearGradient(-10, -10, 10, 10);
      metalGrad.addColorStop(0, '#D7DFDF');
      metalGrad.addColorStop(0.5, '#6A7A82');
      metalGrad.addColorStop(1, '#2D373F');
      ctx.fillStyle = metalGrad;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-10, -10, 20, 20, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.emerald;
      ctx.fillRect(-6, -2.2, 12, 4.4);
      ctx.fillRect(-2.2, -6, 4.4, 12);
    } else {
      // Brushed brass & incandescent amber signal battery cell
      ctx.rotate(Math.PI / 4 + state.time * 0.9);
      const brassGrad = ctx.createLinearGradient(-8, -8, 8, 8);
      brassGrad.addColorStop(0, '#FFF1C1');
      brassGrad.addColorStop(0.45, '#E9B44C');
      brassGrad.addColorStop(1, '#7D541B');
      ctx.fillStyle = brassGrad;
      ctx.strokeStyle = PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-8, -8, 16, 16);
      ctx.strokeRect(-8, -8, 16, 16);

      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(-2.5, -2.5, 5, 5);
    }

    ctx.restore();
  }
}

function drawProjectiles(ctx, state) {
  // Player incandescent tracer slugs & electromagnetic rail lances
  for (let i = 0; i < state.projectiles.length; i++) {
    const b = state.projectiles[i];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);

    if (b.weaponId === 'rail') {
      // Ionized high-velocity rail slug with glowing trail
      ctx.globalCompositeOperation = 'lighter';
      const trail = ctx.createLinearGradient(-34, 0, 12, 0);
      trail.addColorStop(0, 'rgba(82, 196, 160, 0)');
      trail.addColorStop(0.6, 'rgba(82, 196, 160, 0.55)');
      trail.addColorStop(1, 'rgba(235, 255, 248, 0.95)');
      ctx.fillStyle = trail;
      ctx.fillRect(-34, -5.5, 46, 11);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-14, -2.4, 24, 4.8, 2.4);
      ctx.fill();
    } else {
      // Volumetric luminous halo + incandescent tungsten tracer core
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
      glow.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
      glow.addColorStop(0.4, b.weaponId === 'scatter' ? 'rgba(233, 180, 76, 0.6)' : 'rgba(224, 124, 70, 0.6)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      const streak = ctx.createLinearGradient(-16, 0, 8, 0);
      streak.addColorStop(0, 'rgba(255, 160, 80, 0)');
      streak.addColorStop(1, '#FFFDF2');
      ctx.fillStyle = streak;
      ctx.beginPath();
      ctx.roundRect(-16, -2.5, 24, 5, 2.5);
      ctx.fill();
    }
    ctx.restore();
  }

  // Hostile crimson laser lances
  for (let i = 0; i < state.enemyProjectiles.length; i++) {
    const ep = state.enemyProjectiles[i];
    ctx.save();
    ctx.translate(ep.x, ep.y);
    ctx.rotate(ep.angle);
    ctx.globalCompositeOperation = 'lighter';

    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
    glow.addColorStop(0, 'rgba(255, 225, 225, 0.95)');
    glow.addColorStop(0.4, 'rgba(223, 55, 55, 0.65)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFF0F0';
    ctx.beginPath();
    ctx.roundRect(-11, -2.4, 21, 4.8, 2.4);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticlesAndPopups(ctx, state) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const pt = state.particles[i];
    if (!pt.active) continue;
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    const s = pt.size * (0.45 + alpha * 0.6);

    if (pt.shape === 'spark') {
      // Hot metallic grinding spark streak with incandescent white core
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(Math.atan2(pt.vy, pt.vx));
      ctx.fillStyle = pt.color;
      ctx.fillRect(-s * 2.1, -s * 0.45, s * 3.8, s * 0.9);
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(-s * 0.6, -s * 0.22, s * 1.6, s * 0.44);
    } else {
      // Soft dark industrial smoke puff + debris shard
      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = '#14171C';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, s * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - s * 0.5, pt.y - s * 0.5, s, s);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.font = '700 13px "SFMono-Regular", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
    const ft = state.floatingTexts[i];
    if (!ft.active) continue;
    const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = PALETTE.outline;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function drawStudioLightingOverlay(ctx, state) {
  // Subtle overhead warm industrial bay light + deep edge falloff unifying all sprites into one physical room
  const cx = state.phase === 'title' ? WORLD_W * 0.64 : WORLD_W * 0.5;
  const light = ctx.createRadialGradient(cx, WORLD_H * 0.46, 80, WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.68);
  light.addColorStop(0, 'rgba(255, 224, 182, 0.06)');
  light.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  light.addColorStop(1, 'rgba(5, 8, 12, 0.42)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}

function drawWaveBanner(ctx, state) {
  if (state.phase !== 'playing' || state.waveBannerTimer <= 0 || !state.waveBannerText) return;
  const alpha = Math.min(1, state.waveBannerTimer / 0.45, (2.0 - state.waveBannerTimer + 0.1) / 0.25);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = '700 16px "SFMono-Regular", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = ARENA_PAD + 60;
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(state.waveBannerText, WORLD_W * 0.5, y);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(state.waveBannerText, WORLD_W * 0.5, y);
  ctx.restore();
}

function drawLowHullVignette(ctx, state) {
  if (state.phase !== 'playing' && state.phase !== 'defeat_beat') return;
  if (state.player.hull > 2) return;
  const pulse = 0.55 + Math.sin(state.time * 7) * 0.25;
  const intensity = state.player.hull <= 1 ? 0.36 * pulse : 0.18 * pulse;
  const grad = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.5, WORLD_H * 0.3, WORLD_W * 0.5, WORLD_H * 0.5, WORLD_W * 0.62);
  grad.addColorStop(0, 'rgba(223, 79, 79, 0)');
  grad.addColorStop(1, `rgba(223, 79, 79, ${intensity.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}

function drawPointerReticle(ctx, state, input) {
  if (state.phase !== 'playing' || !input || !input.pointerActive) return;
  const x = input.pointerX;
  const y = input.pointerY;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(244, 239, 233, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(0, -15);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 15);
  ctx.stroke();
  ctx.restore();
}

export function initRendererAssets(onReady) {
  preloadGameAssets(onReady);
}

export function renderGame(ctx, state, cssWidth, cssHeight, input = null) {
  if (!ctx || cssWidth <= 0 || cssHeight <= 0) return;

  // Ensure photorealistic assets are queued for loading once
  preloadGameAssets();

  const scale = Math.min(cssWidth / WORLD_W, cssHeight / WORLD_H);
  const offsetX = (cssWidth - WORLD_W * scale) * 0.5;
  const offsetY = (cssHeight - WORLD_H * scale) * 0.5;

  ctx.save();
  ctx.fillStyle = PALETTE.bgDeep;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  ctx.translate(offsetX + state.shakeX * scale, offsetY + state.shakeY * scale);
  ctx.scale(scale, scale);

  drawFloorAndDecals(ctx, state);

  if (state.phase === 'title') {
    for (let i = 0; i < state.ambientDrones.length; i++) {
      const d = state.ambientDrones[i];
      drawEnemyBody(
        ctx,
        {
          type: d.type,
          x: d.x,
          y: d.y,
          facing: d.facing,
          radius: ENEMY_SPECS[d.type].radius,
          color: ENEMY_SPECS[d.type].color,
        },
        true
      );
    }
    drawPlayer(ctx, state);
  } else {
    drawPickups(ctx, state);

    for (let i = 0; i < state.enemies.length; i++) {
      drawEnemyTelegraph(ctx, state.enemies[i]);
    }
    for (let i = 0; i < state.enemies.length; i++) {
      drawEnemyBody(ctx, state.enemies[i], false);
    }

    drawProjectiles(ctx, state);
    drawPlayer(ctx, state);
    drawParticlesAndPopups(ctx, state);
    drawPointerReticle(ctx, state, input);
    drawWaveBanner(ctx, state);
    drawLowHullVignette(ctx, state);
  }

  drawStudioLightingOverlay(ctx, state);
  ctx.restore();

  return { scale, offsetX, offsetY };
}
