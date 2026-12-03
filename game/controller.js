// Circuit Breaker — Mountable Game Shell Controller (Embedded & Fullscreen modes)
// Decouples 60Hz Canvas2D simulation/rendering from discrete DOM HUD updates.

import {
  WORLD_W,
  WORLD_H,
  WEAPONS,
  WEAPON_ORDER,
  DIFFICULTIES,
  MAPS,
  createGameState,
  selectMap,
  startRun,
  continueEndless,
  togglePause,
  returnToTitle,
  selectWeapon,
  stepSimulation,
  formatTaskProgressLabel,
  getTaskFraction,
} from './engine.js';
import { createGameAudio } from './audio.js';
import { renderGame, initRendererAssets } from './renderer.js';
import { createGameRenderer3D } from './renderer3d.js';
import { initOfflineSupport } from './offline.js';
import { computeJoystickVector, computeGamepadInput } from './joystick.js';

const STORAGE_BEST_SCORE = 'cb_best_score_v1';
const STORAGE_BEST_WAVE = 'cb_best_wave_v1';
const STORAGE_MAP_KEY = 'cb_map_id_v1';

function readStoredNumber(key) {
  try {
    const val = Number(localStorage.getItem(key));
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function writeStoredNumber(key, val) {
  try {
    localStorage.setItem(key, String(Math.max(0, Math.floor(val))));
  } catch {
    // ignore storage errors
  }
}

function hullSocketSvg(variant) {
  // 3 distinct readable states: 'full', 'cracked', 'empty'
  if (variant === 'full') {
    return `<svg class="cb-hull-pip" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5L20 6.5V13.2C20 17.6 16.5 20.6 12 22C7.5 20.6 4 17.6 4 13.2V6.5L12 2.5Z" fill="#D67A4B" stroke="#0A0E14" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M12 5L17.4 7.8V12.8C17.4 15.9 14.9 18.2 12 19.3" fill="none" stroke="#F4EFE9" stroke-opacity="0.48" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="12" cy="11.5" r="2.4" fill="#F4EFE9"/>
    </svg>`;
  }
  if (variant === 'cracked') {
    return `<svg class="cb-hull-pip" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5L20 6.5V13.2C20 17.6 16.5 20.6 12 22C7.5 20.6 4 17.6 4 13.2V6.5L12 2.5Z" fill="#DF4F4F" stroke="#0A0E14" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M13 6L10.5 11.2L13.4 12.6L10.8 18" fill="none" stroke="#0A0E14" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  return `<svg class="cb-hull-pip" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5L20 6.5V13.2C20 17.6 16.5 20.6 12 22C7.5 20.6 4 17.6 4 13.2V6.5L12 2.5Z" fill="rgba(10,14,20,0.65)" stroke="rgba(244,239,233,0.28)" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

function buildShellMarkup(mode) {
  const backLinkHtml =
    mode === 'fullscreen'
      ? `<a href="/main" class="cb-back-link" aria-label="Back to portfolio">← Back to Portfolio</a>`
      : `<span class="cb-back-link" aria-hidden="true">Interactive Arena</span>`;

  const weaponButtonsHtml = WEAPON_ORDER.map((id) => {
    const w = WEAPONS[id];
    const costLabel = w.energyCost === 0 ? 'FREE' : `${w.energyCost} EN`;
    return `<button type="button" class="cb-weapon-slot" data-weapon="${w.id}" aria-pressed="${w.id === 'pulse' ? 'true' : 'false'}" tabindex="-1">
      <span class="cb-weapon-head">
        <span>[${w.key}] ${w.name}</span>
        <span class="cb-weapon-cost">${costLabel}</span>
      </span>
      <span class="cb-weapon-role">${w.role}</span>
    </button>`;
  }).join('');

  return `
    <div class="cb-root cb-mode-${mode}" data-phase="title" data-testid="circuit-breaker-root">
      <div class="cb-canvas-wrap">
        <canvas class="cb-canvas" data-testid="game-canvas" tabindex="0" aria-label="Circuit Breaker game arena"></canvas>
      </div>

      <!-- TITLE SCREEN -->
      <div class="cb-layer cb-title-screen" data-layer="title">
        <div class="cb-title-top">
          ${backLinkHtml}
          <div class="cb-title-meta">
            <span class="cb-title-best" data-ref="titleBest">Best 0 · Wave 0</span>
            <span class="cb-title-sep" data-ref="titleOfflineSep" aria-hidden="true">·</span>
            <span class="cb-title-offline" data-ref="titleOffline">Caching offline…</span>
          </div>
        </div>

        <div class="cb-title-body">
          <div class="cb-title-lockup" role="img" aria-label="Circuit Breaker">
            <div class="cb-title-logo-frame">
              <img
                class="cb-title-logo"
                src="/src/assets/images/circuit_breaker_logo_1796195607460.jpg"
                alt="Circuit Breaker machined shield emblem"
                referrerpolicy="no-referrer"
              />
            </div>
            <div class="cb-title-wordmark" aria-hidden="true">
              <span class="cb-title-wordmark-top">CIRCUIT</span>
              <span class="cb-title-wordmark-bot">BREAKER</span>
              <span class="cb-title-wordmark-rule"></span>
            </div>
          </div>

          <p class="cb-title-desc" data-ref="titleDesc">
            Pilot a 3D CNC-machined pulse rover across an industrial robotics test bay with dynamic trending beats. Collect brass signal cores to charge piercing rail lances.
          </p>

          <div class="cb-map-group" role="group" aria-label="Battle theater">
            <button type="button" class="cb-map-btn" data-map="bay" aria-pressed="true">Robotics Bay</button>
            <button type="button" class="cb-map-btn is-expansion" data-map="nairobi" aria-pressed="false">
              <span>Nairobi City</span>
              <span class="cb-map-tag">Warfare</span>
            </button>
          </div>

          <div class="cb-title-controls-row">
            <div class="cb-diff-group" role="group" aria-label="Difficulty">
              <button type="button" class="cb-diff-btn" data-difficulty="standard" aria-pressed="true">Standard</button>
              <button type="button" class="cb-diff-btn" data-difficulty="overclock" aria-pressed="false">Overclock (1.5x)</button>
            </div>
            <button type="button" class="cb-beat-pill" data-action="beat" aria-label="Switch beat track" title="Switch Beat Track [B]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 18V5l12-2v13"></path>
                <circle cx="6" cy="18" r="3"></circle>
                <circle cx="18" cy="16" r="3"></circle>
              </svg>
              <span data-ref="titleBeatLabel">Amapiano</span>
            </button>
          </div>

          <div class="cb-title-actions">
            <button type="button" class="cb-btn cb-btn-primary" data-start="true">Start Game</button>
            ${
              mode === 'embedded'
                ? `<a href="/game" class="cb-btn cb-btn-secondary">Full Screen</a>`
                : ''
            }
            <button type="button" class="cb-btn cb-btn-secondary" data-action="install" hidden>Install Game</button>
          </div>
        </div>

        <p class="cb-control-hint">Touch / Joystick · WASD Move · Fire / Shift Dash · 1–3 Weapons · Gamepad Ready</p>
      </div>

      <!-- PLAYING HUD -->
      <div class="cb-layer cb-hud" data-layer="hud" hidden>
        <div class="cb-hud-top">
          <div class="cb-hud-cluster" aria-label="Rover vitals">
            <div class="cb-hull-wrap">
              <span class="cb-metric-kicker" data-ref="hullLabel">HULL 5/5 · INTACT</span>
              <div class="cb-hull-row" data-ref="hullRow"></div>
            </div>
            <div class="cb-energy-wrap">
              <span class="cb-metric-kicker" data-ref="energyLabel">CAP 100</span>
              <div class="cb-energy-track" aria-hidden="true">
                <div class="cb-energy-fill" data-ref="energyFill"></div>
              </div>
            </div>
          </div>

          <div class="cb-hud-cluster" aria-label="Run telemetry">
            <div class="cb-metric">
              <span class="cb-metric-kicker">WAVE</span>
              <span class="cb-metric-val" data-ref="waveVal">1</span>
            </div>
            <div class="cb-metric">
              <span class="cb-metric-kicker">SCORE</span>
              <span class="cb-metric-val" data-ref="scoreVal">0</span>
            </div>
            <div class="cb-metric">
              <span class="cb-metric-kicker">COMBO</span>
              <span class="cb-metric-val is-combo" data-ref="comboVal">x1</span>
            </div>
          </div>

          <div class="cb-hud-utils">
            <button type="button" class="cb-beat-btn" data-action="beat" aria-label="Switch beat track" title="Switch Beat Track [B]" tabindex="-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 18V5l12-2v13"></path>
                <circle cx="6" cy="18" r="3"></circle>
                <circle cx="18" cy="16" r="3"></circle>
              </svg>
              <span class="cb-beat-btn-label" data-ref="hudBeatLabel">Amapiano</span>
            </button>
            <button type="button" class="cb-icon-btn" data-action="mute" aria-label="Mute sound" aria-pressed="false" title="Mute [M]" tabindex="-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                <path data-ref="soundWaves" d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"></path>
              </svg>
            </button>
            <button type="button" class="cb-icon-btn" data-action="pause" aria-label="Pause game" title="Pause [P]" tabindex="-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16"></rect>
                <rect x="14" y="4" width="4" height="16"></rect>
              </svg>
            </button>
            <button type="button" class="cb-icon-btn" data-action="restart" aria-label="Restart run" title="Restart [R]" tabindex="-1">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
                <path d="M3 3v5h5"></path>
              </svg>
            </button>
          </div>
        </div>

        <div class="cb-task-strip" data-ref="taskBar" data-testid="nairobi-task-bar" role="status" aria-live="polite" hidden>
          <div class="cb-task-row">
            <span class="cb-task-code" data-ref="taskCode">OP 01 · KICC PLAZA</span>
            <span class="cb-task-title" data-ref="taskTitle">SECURE KICC RELAY</span>
            <span class="cb-task-status" data-ref="taskStatus">0% · HOLD ZONE</span>
          </div>
          <div class="cb-task-track" aria-hidden="true">
            <div class="cb-task-fill" data-ref="taskFill"></div>
          </div>
        </div>

        <div class="cb-wave-banner" data-ref="waveBanner" role="status" aria-live="polite" hidden>WAVE 1 OF 5</div>

        <div class="cb-hud-bottom">
          <div class="cb-weapon-dock" role="group" aria-label="Weapon loadout">
            ${weaponButtonsHtml}
          </div>
        </div>
      </div>

      <!-- ANALOG JOYSTICK & TOUCH ACTION CONTROLS -->
      <div class="cb-touch-pad" data-layer="touch" hidden>
        <div
          class="cb-joystick"
          data-ref="joystick"
          data-testid="game-joystick"
          data-active="false"
          data-dx="0"
          data-dy="0"
          role="application"
          aria-label="Movement joystick"
        >
          <div class="cb-joystick-base" aria-hidden="true">
            <svg class="cb-joystick-dial" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(244,239,233,0.16)" stroke-width="1.5" stroke-dasharray="4 4"/>
              <circle cx="60" cy="60" r="28" fill="none" stroke="rgba(214,122,75,0.22)" stroke-width="1"/>
              <line x1="60" y1="12" x2="60" y2="24" stroke="rgba(244,239,233,0.34)" stroke-width="1.5" stroke-linecap="round"/>
              <line x1="60" y1="96" x2="60" y2="108" stroke="rgba(244,239,233,0.34)" stroke-width="1.5" stroke-linecap="round"/>
              <line x1="12" y1="60" x2="24" y2="60" stroke="rgba(244,239,233,0.34)" stroke-width="1.5" stroke-linecap="round"/>
              <line x1="96" y1="60" x2="108" y2="60" stroke="rgba(244,239,233,0.34)" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <div class="cb-joystick-knob" data-ref="joystickKnob">
              <span class="cb-joystick-core"></span>
            </div>
          </div>
        </div>
        <div class="cb-touch-actions">
          <button type="button" class="cb-touch-btn cb-touch-btn-wide" data-touch="dash" aria-label="Dash" tabindex="-1">DASH</button>
          <button type="button" class="cb-touch-btn cb-touch-btn-wide cb-touch-btn-fire" data-touch="fire" aria-label="Fire weapon" tabindex="-1">FIRE</button>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div class="cb-layer cb-modal-backdrop" data-layer="pause" hidden role="dialog" aria-modal="true" aria-labelledby="cbPauseHeading">
        <div class="cb-modal-card">
          <div class="cb-modal-header">
            <span class="cb-modal-kicker">Paused</span>
            <h3 class="cb-modal-title" id="cbPauseHeading">Arena Paused</h3>
            <p class="cb-modal-sub">Resume right where you left off or reset the run.</p>
          </div>
          <div class="cb-stat-grid">
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label">Wave</span>
              <span class="cb-stat-tile-val" data-ref="pauseWave">1</span>
            </div>
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label">Score</span>
              <span class="cb-stat-tile-val" data-ref="pauseScore">0</span>
            </div>
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label">Hull</span>
              <span class="cb-stat-tile-val" data-ref="pauseHull">5/5</span>
            </div>
          </div>
          <div class="cb-modal-actions">
            <button type="button" class="cb-btn cb-btn-primary" data-action="resume">Resume</button>
            <button type="button" class="cb-btn cb-btn-secondary" data-action="restart">Restart</button>
            <button type="button" class="cb-btn cb-btn-secondary" data-action="title">Title</button>
          </div>
        </div>
      </div>

      <!-- GAME OVER / VICTORY MODAL -->
      <div class="cb-layer cb-modal-backdrop" data-layer="gameover" hidden role="dialog" aria-modal="true" aria-labelledby="cbEndHeading">
        <div class="cb-modal-card">
          <div class="cb-modal-header">
            <span class="cb-modal-kicker" data-ref="endKicker">Run Complete</span>
            <h3 class="cb-modal-title" id="cbEndHeading" data-ref="endTitle">Hull Breached</h3>
            <p class="cb-modal-sub" data-ref="endSub">Your rover was overwhelmed in the drafting arena.</p>
          </div>
          <div class="cb-stat-grid">
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label" data-ref="endStat1Label">Score / Best</span>
              <span class="cb-stat-tile-val" data-ref="endStat1Val">0 / 0</span>
            </div>
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label" data-ref="endStat2Label">Wave Reached</span>
              <span class="cb-stat-tile-val" data-ref="endStat2Val">1</span>
            </div>
            <div class="cb-stat-tile">
              <span class="cb-stat-tile-label" data-ref="endStat3Label">Nodes / Kills</span>
              <span class="cb-stat-tile-val" data-ref="endStat3Val">0 / 0</span>
            </div>
          </div>
          <div class="cb-modal-actions">
            <button type="button" class="cb-btn cb-btn-primary" data-action="play-again" data-start="true">Try Again</button>
            <button type="button" class="cb-btn cb-btn-secondary" data-action="endless" hidden>Continue Endless</button>
            <button type="button" class="cb-btn cb-btn-secondary" data-action="title">Title</button>
            ${
              mode === 'fullscreen'
                ? `<a href="/main" class="cb-btn cb-btn-secondary">Portfolio</a>`
                : ''
            }
          </div>
        </div>
      </div>
      <!-- IOS INSTALL GUIDE MODAL -->
      <div class="cb-layer cb-modal-backdrop" data-layer="ios-install" hidden role="dialog" aria-modal="true" aria-labelledby="cbIosHeading">
        <div class="cb-modal-card">
          <div class="cb-modal-header">
            <span class="cb-modal-kicker">Play Offline</span>
            <h3 class="cb-modal-title" id="cbIosHeading">Add to Home Screen</h3>
            <p class="cb-modal-sub">Install Circuit Breaker on your iPhone or iPad to launch full-screen anytime without an internet connection.</p>
          </div>
          <ol class="cb-ios-steps">
            <li>Tap the <strong>Share</strong> button in Safari's toolbar.</li>
            <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> to save Circuit Breaker for offline play.</li>
          </ol>
          <div class="cb-modal-actions">
            <button type="button" class="cb-btn cb-btn-primary" data-action="close-ios-install">Got It</button>
          </div>
        </div>
      </div>

      <!-- OFFLINE CONNECTIVITY INDICATOR (Shown only while offline) -->
      <div class="cb-offline-banner" data-ref="offlineBanner" role="status" aria-live="polite" hidden>
        <span class="cb-offline-dot" aria-hidden="true"></span>
        <span>Offline Mode · Playing from local cache</span>
      </div>
    </div>
  `;
}

export function mountCircuitBreaker(container, options = {}) {
  if (!container) return null;
  const mode = options.mode === 'fullscreen' ? 'fullscreen' : 'embedded';

  container.innerHTML = buildShellMarkup(mode);
  const root = container.querySelector('.cb-root');
  const canvas = root.querySelector('.cb-canvas');

  // Initialize Three.js 3D WebGL PBR Renderer (with clean Canvas2D fallback if WebGL is unavailable)
  let renderer3d = null;
  let ctx = null;
  try {
    renderer3d = createGameRenderer3D(canvas);
    root.dataset.renderer = 'webgl3d';
  } catch (err) {
    console.warn('[Circuit Breaker] WebGL 3D renderer unavailable, falling back to 2D canvas:', err);
    ctx = canvas.getContext('2d');
    root.dataset.renderer = 'canvas2d';
  }

  // Graceful WebGL context-loss & restoration handling across mobile browsers / tab switches
  const onWebglContextLost = (e) => {
    e.preventDefault();
  };
  const onWebglContextRestored = () => {
    resizeCanvas();
    needsStaticRedraw = true;
    drawCurrentFrame(null);
  };
  canvas.addEventListener('webglcontextlost', onWebglContextLost);
  canvas.addEventListener('webglcontextrestored', onWebglContextRestored);

  // Detect touch-first devices (phones, iPads, Android tablets, foldables, hybrid screens)
  function detectInitialInputMode() {
    if (typeof window === 'undefined') return 'pointer';
    const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const anyCoarse = Boolean(window.matchMedia?.('(any-pointer: coarse)')?.matches);
    const touchCapable = (navigator?.maxTouchPoints || 0) > 0;
    if (coarse || ((anyCoarse || touchCapable) && window.innerWidth <= 1180)) {
      return 'touch';
    }
    return 'pointer';
  }
  root.dataset.input = detectInitialInputMode();
  function setInputMode(nextMode) {
    if (root.dataset.input !== nextMode) {
      root.dataset.input = nextMode;
    }
  }

  const layerTitle = root.querySelector('[data-layer="title"]');
  const layerHud = root.querySelector('[data-layer="hud"]');
  const layerTouch = root.querySelector('[data-layer="touch"]');
  const layerPause = root.querySelector('[data-layer="pause"]');
  const layerGameover = root.querySelector('[data-layer="gameover"]');
  const layerIosInstall = root.querySelector('[data-layer="ios-install"]');

  const refs = {
    titleBest: root.querySelector('[data-ref="titleBest"]'),
    titleDesc: root.querySelector('[data-ref="titleDesc"]'),
    titleOfflineSep: root.querySelector('[data-ref="titleOfflineSep"]'),
    titleOffline: root.querySelector('[data-ref="titleOffline"]'),
    titleBeatLabel: root.querySelector('[data-ref="titleBeatLabel"]'),
    hudBeatLabel: root.querySelector('[data-ref="hudBeatLabel"]'),
    taskBar: root.querySelector('[data-ref="taskBar"]'),
    taskCode: root.querySelector('[data-ref="taskCode"]'),
    taskTitle: root.querySelector('[data-ref="taskTitle"]'),
    taskStatus: root.querySelector('[data-ref="taskStatus"]'),
    taskFill: root.querySelector('[data-ref="taskFill"]'),
    waveBanner: root.querySelector('[data-ref="waveBanner"]'),
    offlineBanner: root.querySelector('[data-ref="offlineBanner"]'),
    hullLabel: root.querySelector('[data-ref="hullLabel"]'),
    hullRow: root.querySelector('[data-ref="hullRow"]'),
    energyLabel: root.querySelector('[data-ref="energyLabel"]'),
    energyFill: root.querySelector('[data-ref="energyFill"]'),
    waveVal: root.querySelector('[data-ref="waveVal"]'),
    scoreVal: root.querySelector('[data-ref="scoreVal"]'),
    comboVal: root.querySelector('[data-ref="comboVal"]'),
    soundWaves: root.querySelector('[data-ref="soundWaves"]'),
    pauseWave: root.querySelector('[data-ref="pauseWave"]'),
    pauseScore: root.querySelector('[data-ref="pauseScore"]'),
    pauseHull: root.querySelector('[data-ref="pauseHull"]'),
    endKicker: root.querySelector('[data-ref="endKicker"]'),
    endTitle: root.querySelector('[data-ref="endTitle"]'),
    endSub: root.querySelector('[data-ref="endSub"]'),
    endStat1Label: root.querySelector('[data-ref="endStat1Label"]'),
    endStat1Val: root.querySelector('[data-ref="endStat1Val"]'),
    endStat2Label: root.querySelector('[data-ref="endStat2Label"]'),
    endStat2Val: root.querySelector('[data-ref="endStat2Val"]'),
    endStat3Label: root.querySelector('[data-ref="endStat3Label"]'),
    endStat3Val: root.querySelector('[data-ref="endStat3Val"]'),
    joystick: root.querySelector('[data-ref="joystick"]'),
    joystickKnob: root.querySelector('[data-ref="joystickKnob"]'),
  };

  const muteBtn = root.querySelector('[data-action="mute"]');
  const beatButtons = Array.from(root.querySelectorAll('[data-action="beat"]'));
  const installBtn = root.querySelector('[data-action="install"]');
  const closeIosBtn = root.querySelector('[data-action="close-ios-install"]');
  const playAgainBtn = root.querySelector('[data-action="play-again"]');
  const endlessBtn = root.querySelector('[data-action="endless"]');
  const mapButtons = Array.from(root.querySelectorAll('.cb-map-btn'));
  const diffButtons = Array.from(root.querySelectorAll('.cb-diff-btn'));
  const weaponButtons = Array.from(root.querySelectorAll('.cb-weapon-slot'));

  let initialMapId = 'bay';
  try {
    const savedMap = localStorage.getItem(STORAGE_MAP_KEY);
    if (savedMap && MAPS[savedMap]) initialMapId = savedMap;
  } catch {
    initialMapId = 'bay';
  }
  const urlParams = new URLSearchParams(window.location.search);
  const queryMap = urlParams.get('map');
  if (queryMap && MAPS[queryMap]) {
    initialMapId = queryMap;
  }

  const audio = createGameAudio();
  const state = createGameState({
    difficulty: 'standard',
    mapId: initialMapId,
    bestScore: readStoredNumber(STORAGE_BEST_SCORE),
    bestWave: readStoredNumber(STORAGE_BEST_WAVE),
  });

  // Live canvas metrics updated via ResizeObserver
  let cssWidth = 900;
  let cssHeight = 540;
  let lastViewportTransform = { scale: 1, offsetX: 0, offsetY: 0 };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    cssWidth = Math.max(1, Math.round(rect.width));
    cssHeight = Math.max(1, Math.round(rect.height));
    if (renderer3d) {
      renderer3d.resize(cssWidth, cssHeight);
    } else if (ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(cssWidth * dpr);
      const nextH = Math.round(cssHeight * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function screenToWorld(clientX, clientY) {
    if (renderer3d) {
      return renderer3d.screenToWorld(clientX, clientY);
    }
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const scale = lastViewportTransform.scale || Math.min(rect.width / WORLD_W, rect.height / WORLD_H) || 1;
    const offsetX = lastViewportTransform.offsetX;
    const offsetY = lastViewportTransform.offsetY;
    return {
      x: (localX - offsetX) / scale,
      y: (localY - offsetY) / scale,
    };
  }

  const resizeObserver = new ResizeObserver(() => resizeCanvas());
  resizeObserver.observe(canvas);
  const onViewportChange = () => {
    resizeCanvas();
    needsStaticRedraw = true;
  };
  window.addEventListener('orientationchange', onViewportChange);
  window.visualViewport?.addEventListener('resize', onViewportChange);
  resizeCanvas();

  // Unified input hub (multi-touch analog joystick + canvas aim + WASD + Gamepad API)
  const keysPressed = new Set();
  const touchHeld = { fire: false, firePointerId: null };
  const joystickState = {
    pointerId: null,
    x: 0,
    y: 0,
    active: false,
  };
  const gamepadPrev = {
    fire: false,
    dash: false,
    weaponNext: false,
    pause: false,
    start: false,
  };
  const inputState = {
    canvasPointerId: null,
    pointerActive: false,
    pointerX: WORLD_W * 0.5,
    pointerY: WORLD_H * 0.5,
    mouseDown: false,
    fireJustPressed: false,
    dashJustPressed: false,
    pendingWeaponId: null,
  };

  function resetJoystick() {
    joystickState.pointerId = null;
    joystickState.x = 0;
    joystickState.y = 0;
    joystickState.active = false;
    if (refs.joystick) {
      refs.joystick.dataset.active = 'false';
      refs.joystick.dataset.dx = '0';
      refs.joystick.dataset.dy = '0';
      refs.joystick.classList.remove('is-active');
    }
    if (refs.joystickKnob) {
      refs.joystickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
  }

  function clearInputs() {
    keysPressed.clear();
    inputState.canvasPointerId = null;
    inputState.mouseDown = false;
    inputState.fireJustPressed = false;
    inputState.dashJustPressed = false;
    touchHeld.fire = false;
    touchHeld.firePointerId = null;
    resetJoystick();
  }

  // Last HUD values cache to avoid redundant DOM writes at 60Hz
  const hudCache = {
    phase: null,
    hull: -1,
    maxHull: -1,
    energy: -1,
    wave: -1,
    score: -1,
    combo: -1,
    weaponId: null,
    bestScore: -1,
    bestWave: -1,
    lowScatter: null,
    lowRail: null,
    bannerText: '',
    bannerVisible: false,
    taskVisible: false,
    taskCode: '',
    taskTitle: '',
    taskStatus: '',
    taskFrac: -1,
    taskUrgent: false,
  };

  function syncMapUI() {
    const mapSpec = MAPS[state.mapId] || MAPS.bay;
    root.dataset.map = mapSpec.id;
    mapButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.map === mapSpec.id));
    });
    if (refs.titleDesc) {
      refs.titleDesc.textContent = mapSpec.description;
    }
  }

  function syncBeatUI() {
    const track = audio.getBeatTrack();
    const isOff = track.id === 'off';
    if (refs.titleBeatLabel) refs.titleBeatLabel.textContent = track.shortName;
    if (refs.hudBeatLabel) refs.hudBeatLabel.textContent = track.shortName;
    beatButtons.forEach((btn) => {
      btn.classList.toggle('is-off', isOff);
      btn.setAttribute('aria-label', `Beat track: ${track.name}. Click to switch`);
      btn.title = `${track.name} (${track.genre}) — Press [B] to switch`;
    });
  }

  function syncMuteUI() {
    const isMuted = audio.isMuted();
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    muteBtn.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
    if (refs.soundWaves) {
      refs.soundWaves.style.opacity = isMuted ? '0.18' : '1';
    }
  }

  function syncBodyState(phase) {
    const mapped = phase === 'defeat_beat' ? 'playing' : phase;
    root.dataset.phase = mapped;
    if (mode === 'fullscreen') {
      document.body.dataset.state = mapped;
    } else if (mapped !== 'title' || !document.body.dataset.state) {
      document.body.dataset.state = mapped;
    }
  }

  function syncPhaseLayers() {
    const phase = state.phase;
    const uiPhase = phase === 'defeat_beat' ? 'playing' : phase;
    syncBodyState(phase);

    layerTitle.hidden = uiPhase !== 'title';
    layerHud.hidden = uiPhase !== 'playing';
    layerTouch.hidden = uiPhase !== 'playing';
    layerPause.hidden = uiPhase !== 'paused';
    layerGameover.hidden = uiPhase !== 'gameover';

    if (uiPhase === 'title') {
      refs.titleBest.textContent = `Best ${state.bestScore} · Wave ${state.bestWave}`;
    } else if (uiPhase === 'paused') {
      refs.pauseWave.textContent = String(state.wave);
      refs.pauseScore.textContent = String(Math.round(state.score));
      refs.pauseHull.textContent = `${state.player.hull}/${state.player.maxHull}`;
    } else if (uiPhase === 'gameover' && state.endSnapshot) {
      const snap = state.endSnapshot;
      const isWin = snap.outcome === 'victory';
      const isNairobi = snap.mapId === 'nairobi';
      refs.endKicker.textContent = isWin
        ? isNairobi
          ? 'Nairobi Operations Complete'
          : 'Sector Cleared'
        : 'Game Over';
      refs.endKicker.className = `cb-modal-kicker ${isWin ? 'is-victory' : 'is-defeat'}`;
      refs.endTitle.textContent = isWin
        ? isNairobi
          ? 'Nairobi Liberated'
          : 'Blueprint Secured'
        : 'Hull Breached';
      refs.endSub.textContent = isWin
        ? isNairobi
          ? `Completed all ${snap.tasksCompleted || 5} Nairobi City warring tasks in ${snap.clearTime}s with ${snap.hullRemaining}/${snap.maxHull} hull remaining.`
          : `Cleared all 5 waves in ${snap.clearTime}s with ${snap.hullRemaining}/${snap.maxHull} hull remaining.`
        : isNairobi
        ? `Completed ${snap.tasksCompleted || 0} Nairobi operations and eliminated ${snap.kills} hostile units.`
        : `Reached Wave ${snap.wave} and eliminated ${snap.kills} hostile units.`;

      if (isWin) {
        refs.endStat1Label.textContent = 'Score / Best';
        refs.endStat1Val.textContent = `${snap.score} / ${snap.bestScore}`;
        refs.endStat2Label.textContent = 'Clear Time';
        refs.endStat2Val.textContent = `${snap.clearTime}s`;
        refs.endStat3Label.textContent = 'Hull Left';
        refs.endStat3Val.textContent = `${snap.hullRemaining}/${snap.maxHull}`;
        playAgainBtn.textContent = 'Play Again';
        endlessBtn.hidden = false;
      } else {
        refs.endStat1Label.textContent = 'Score / Best';
        refs.endStat1Val.textContent = `${snap.score} / ${snap.bestScore}`;
        refs.endStat2Label.textContent = isNairobi ? 'Sector' : 'Wave Reached';
        refs.endStat2Val.textContent = String(snap.wave);
        refs.endStat3Label.textContent = isNairobi ? 'Tasks / Kills' : 'Nodes / Kills';
        refs.endStat3Val.textContent = isNairobi
          ? `${snap.tasksCompleted || 0} / ${snap.kills}`
          : `${snap.nodesCollected} / ${snap.kills}`;
        playAgainBtn.textContent = 'Try Again';
        endlessBtn.hidden = true;
      }
    }
  }

  function syncHud() {
    const p = state.player;
    const roundedScore = Math.round(state.score);
    const roundedEnergy = Math.round(p.energy);

    if (hudCache.phase !== state.phase) {
      hudCache.phase = state.phase;
      syncPhaseLayers();
    }

    audio.syncGameState({
      phase: state.phase,
      wave: state.wave,
      combo: state.combo,
    });

    if (refs.taskBar) {
      const task = state.phase === 'playing' && state.mapId === 'nairobi' ? state.activeTask : null;
      const showTask = Boolean(task);
      if (hudCache.taskVisible !== showTask) {
        hudCache.taskVisible = showTask;
        refs.taskBar.hidden = !showTask;
      }
      if (task) {
        const nextCode = `${task.code} · ${task.district}`;
        const nextTitle = task.title;
        const nextStatus = formatTaskProgressLabel(task);
        const nextFrac = Math.round(getTaskFraction(task) * 100);
        const nextUrgent = Boolean(task.zone?.contested);
        if (hudCache.taskCode !== nextCode) {
          hudCache.taskCode = nextCode;
          refs.taskCode.textContent = nextCode;
        }
        if (hudCache.taskTitle !== nextTitle) {
          hudCache.taskTitle = nextTitle;
          refs.taskTitle.textContent = nextTitle;
        }
        if (hudCache.taskStatus !== nextStatus) {
          hudCache.taskStatus = nextStatus;
          refs.taskStatus.textContent = nextStatus;
        }
        if (hudCache.taskFrac !== nextFrac) {
          hudCache.taskFrac = nextFrac;
          refs.taskFill.style.transform = `scaleX(${Math.max(0.02, nextFrac / 100)})`;
        }
        if (hudCache.taskUrgent !== nextUrgent) {
          hudCache.taskUrgent = nextUrgent;
          refs.taskBar.classList.toggle('is-contested', nextUrgent);
        }
      }
    }

    if (refs.waveBanner) {
      const showBanner = state.phase === 'playing' && state.waveBannerTimer > 0 && Boolean(state.waveBannerText);
      if (hudCache.bannerVisible !== showBanner || hudCache.bannerText !== state.waveBannerText) {
        hudCache.bannerVisible = showBanner;
        hudCache.bannerText = state.waveBannerText;
        refs.waveBanner.hidden = !showBanner;
        if (showBanner) refs.waveBanner.textContent = state.waveBannerText;
      }
    }

    if (state.bestScore > hudCache.bestScore) {
      hudCache.bestScore = state.bestScore;
      writeStoredNumber(STORAGE_BEST_SCORE, state.bestScore);
      refs.titleBest.textContent = `Best ${state.bestScore} · Wave ${state.bestWave}`;
    }
    if (state.bestWave > hudCache.bestWave) {
      hudCache.bestWave = state.bestWave;
      writeStoredNumber(STORAGE_BEST_WAVE, state.bestWave);
      refs.titleBest.textContent = `Best ${state.bestScore} · Wave ${state.bestWave}`;
    }

    if (hudCache.hull !== p.hull || hudCache.maxHull !== p.maxHull) {
      hudCache.hull = p.hull;
      hudCache.maxHull = p.maxHull;
      const statusText = p.hull <= 1 ? 'CRITICAL' : p.hull <= 2 ? 'DAMAGED' : 'INTACT';
      refs.hullLabel.textContent = `HULL ${p.hull}/${p.maxHull} · ${statusText}`;
      let pips = '';
      for (let i = 0; i < p.maxHull; i++) {
        if (i < p.hull) {
          pips += hullSocketSvg(p.hull <= 2 ? 'cracked' : 'full');
        } else {
          pips += hullSocketSvg('empty');
        }
      }
      refs.hullRow.innerHTML = pips;
    }

    if (hudCache.energy !== roundedEnergy) {
      hudCache.energy = roundedEnergy;
      refs.energyLabel.textContent = `CAP ${roundedEnergy}`;
      refs.energyFill.style.transform = `scaleX(${Math.max(0, Math.min(1, p.energy / p.maxEnergy))})`;
    }

    if (hudCache.wave !== state.wave) {
      hudCache.wave = state.wave;
      refs.waveVal.textContent = String(state.wave);
    }

    if (hudCache.score !== roundedScore) {
      hudCache.score = roundedScore;
      refs.scoreVal.textContent = String(roundedScore);
    }

    if (hudCache.combo !== state.combo) {
      hudCache.combo = state.combo;
      refs.comboVal.textContent = `x${state.combo}`;
    }

    const lowScatter = p.energy < WEAPONS.scatter.energyCost;
    const lowRail = p.energy < WEAPONS.rail.energyCost;
    if (hudCache.weaponId !== p.weaponId || hudCache.lowScatter !== lowScatter || hudCache.lowRail !== lowRail) {
      hudCache.weaponId = p.weaponId;
      hudCache.lowScatter = lowScatter;
      hudCache.lowRail = lowRail;
      weaponButtons.forEach((btn) => {
        const wId = btn.dataset.weapon;
        btn.setAttribute('aria-pressed', String(wId === p.weaponId));
        btn.classList.toggle('is-low', (wId === 'scatter' && lowScatter) || (wId === 'rail' && lowRail));
      });
    }
  }

  function handleStartGame(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    audio.unlock();
    clearInputs();
    startRun(state, state.difficulty, state.mapId);
    hudCache.phase = null;
    hudCache.hull = -1;
    hudCache.taskVisible = false;
    hudCache.taskFrac = -1;
    syncHud();
    canvas.focus({ preventScroll: true });
  }

  function handleTogglePause(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    if (state.phase !== 'playing' && state.phase !== 'paused') return;
    clearInputs();
    togglePause(state);
    hudCache.phase = null;
    syncHud();
    if (state.phase === 'playing') {
      canvas.focus({ preventScroll: true });
    }
  }

  function handleRestart(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    handleStartGame();
  }

  function handleReturnTitle(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    clearInputs();
    returnToTitle(state);
    hudCache.phase = null;
    hudCache.taskVisible = false;
    syncHud();
  }

  function handleContinueEndless(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    audio.unlock();
    clearInputs();
    if (continueEndless(state)) {
      hudCache.phase = null;
      syncHud();
      canvas.focus({ preventScroll: true });
    }
  }

  // Wire UI buttons
  root.querySelectorAll('[data-start="true"]').forEach((btn) => {
    btn.addEventListener('click', handleStartGame);
  });

  mapButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.map;
      if (!MAPS[next]) return;
      selectMap(state, next);
      try {
        localStorage.setItem(STORAGE_MAP_KEY, next);
      } catch {
        // ignore storage errors
      }
      syncMapUI();
      needsStaticRedraw = true;
      drawCurrentFrame(null);
    });
  });

  diffButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.difficulty;
      if (!DIFFICULTIES[next]) return;
      state.difficulty = next;
      diffButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.difficulty === next)));
    });
  });

  weaponButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      selectWeapon(state, btn.dataset.weapon);
      syncHud();
      canvas.focus({ preventScroll: true });
    });
  });

  root.querySelector('[data-action="pause"]')?.addEventListener('click', handleTogglePause);
  root.querySelector('[data-action="resume"]')?.addEventListener('click', handleTogglePause);
  root.querySelectorAll('[data-action="restart"]').forEach((btn) => btn.addEventListener('click', handleRestart));
  root.querySelectorAll('[data-action="title"]').forEach((btn) => btn.addEventListener('click', handleReturnTitle));
  endlessBtn?.addEventListener('click', handleContinueEndless);
  muteBtn?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    audio.toggleMute();
    syncMuteUI();
    if (state.phase === 'playing') canvas.focus({ preventScroll: true });
  });

  function handleCycleBeat(e) {
    if (e?.currentTarget?.blur) e.currentTarget.blur();
    audio.unlock();
    audio.cycleBeatTrack();
    syncBeatUI();
    if (state.phase === 'playing') canvas.focus({ preventScroll: true });
  }

  beatButtons.forEach((btn) => btn.addEventListener('click', handleCycleBeat));

  function closeIosModal() {
    if (layerIosInstall) layerIosInstall.hidden = true;
  }

  closeIosBtn?.addEventListener('click', closeIosModal);
  layerIosInstall?.addEventListener('click', (e) => {
    if (e.target === layerIosInstall) closeIosModal();
  });

  // Offline Service Worker + PWA Install UI synchronization
  let latestOfflineStatus = null;
  function syncOfflineUI(status) {
    latestOfflineStatus = status;
    const isOffline = !status.online;
    if (refs.offlineBanner) {
      refs.offlineBanner.hidden = !isOffline;
    }
    if (refs.titleOffline && refs.titleOfflineSep) {
      if (isOffline) {
        refs.titleOffline.textContent = 'Offline mode';
        refs.titleOffline.className = 'cb-title-offline is-offline';
        refs.titleOffline.hidden = false;
        refs.titleOfflineSep.hidden = false;
      } else if (status.offlineReady) {
        refs.titleOffline.textContent = 'Offline ready';
        refs.titleOffline.className = 'cb-title-offline is-ready';
        refs.titleOffline.hidden = false;
        refs.titleOfflineSep.hidden = false;
      } else if (status.swSupported) {
        refs.titleOffline.textContent = 'Caching offline…';
        refs.titleOffline.className = 'cb-title-offline';
        refs.titleOffline.hidden = false;
        refs.titleOfflineSep.hidden = false;
      } else {
        refs.titleOffline.hidden = true;
        refs.titleOfflineSep.hidden = true;
      }
    }
    if (installBtn) {
      if (status.isInstalled) {
        installBtn.hidden = true;
      } else if (status.isInstallable) {
        installBtn.textContent = 'Install Game';
        installBtn.hidden = false;
      } else if (status.isIOS) {
        installBtn.textContent = 'Install on iOS';
        installBtn.hidden = false;
      } else {
        installBtn.hidden = true;
      }
    }
  }

  const offline = initOfflineSupport(syncOfflineUI);

  installBtn?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (latestOfflineStatus?.isInstallable) {
      offline.promptInstall();
    } else if (latestOfflineStatus?.isIOS && layerIosInstall) {
      layerIosInstall.hidden = false;
    }
  });

  // Canvas pointer aiming & firing (isolated pointerId so left-thumb joystick never cancels canvas aim/fire)
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      setInputMode('touch');
      if (e.pointerId === joystickState.pointerId || e.pointerId === touchHeld.firePointerId) return;
      if (inputState.canvasPointerId !== null && e.pointerId !== inputState.canvasPointerId) return;
    }
    const world = screenToWorld(e.clientX, e.clientY);
    inputState.pointerActive = true;
    inputState.pointerX = world.x;
    inputState.pointerY = world.y;
  });

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (e.pointerType === 'touch') {
      setInputMode('touch');
    } else if (e.pointerType === 'mouse') {
      setInputMode('pointer');
    }
    if (state.phase !== 'playing') return;
    if (e.pointerId === joystickState.pointerId || e.pointerId === touchHeld.firePointerId) return;
    canvas.focus({ preventScroll: true });
    inputState.canvasPointerId = e.pointerId;
    const world = screenToWorld(e.clientX, e.clientY);
    inputState.pointerActive = true;
    inputState.pointerX = world.x;
    inputState.pointerY = world.y;
    if (e.button === 2) {
      inputState.dashJustPressed = true;
    } else {
      inputState.mouseDown = true;
      inputState.fireJustPressed = true;
    }
  });

  const onWindowPointerUp = (e) => {
    if (inputState.canvasPointerId === null || e.pointerId === inputState.canvasPointerId) {
      inputState.mouseDown = false;
      inputState.canvasPointerId = null;
    }
  };
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('pointercancel', onWindowPointerUp);

  canvas.addEventListener('contextmenu', (e) => {
    if (state.phase === 'playing') e.preventDefault();
  });

  // 360-degree analog virtual joystick (multi-touch + mouse pointer capture)
  function updateJoystickFromPointer(clientX, clientY) {
    if (!refs.joystick || !refs.joystickKnob) return;
    const rect = refs.joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const maxRadius = Math.max(18, rect.width * 0.34);
    const vec = computeJoystickVector(clientX - centerX, clientY - centerY, maxRadius, 0.14);

    joystickState.x = vec.x;
    joystickState.y = vec.y;
    joystickState.active = vec.active;
    refs.joystick.dataset.active = String(vec.active);
    refs.joystick.dataset.dx = vec.x.toFixed(3);
    refs.joystick.dataset.dy = vec.y.toFixed(3);
    refs.joystick.classList.add('is-active');
    refs.joystickKnob.style.transform = `translate3d(${vec.knobX.toFixed(1)}px, ${vec.knobY.toFixed(1)}px, 0)`;
  }

  if (refs.joystick) {
    refs.joystick.addEventListener('pointerdown', (e) => {
      if (state.phase !== 'playing') return;
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      joystickState.pointerId = e.pointerId;
      // Let rover auto-target nearest threat when steering via joystick without a separate aim pointer
      inputState.pointerActive = false;
      try {
        refs.joystick.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events without active pointer id
      }
      updateJoystickFromPointer(e.clientX, e.clientY);
    });

    refs.joystick.addEventListener('pointermove', (e) => {
      if (joystickState.pointerId !== e.pointerId) return;
      e.preventDefault();
      updateJoystickFromPointer(e.clientX, e.clientY);
    });

    const releaseJoystick = (e) => {
      if (joystickState.pointerId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== joystickState.pointerId) return;
      try {
        if (e && e.pointerId !== undefined && refs.joystick.hasPointerCapture?.(e.pointerId)) {
          refs.joystick.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore release errors
      }
      resetJoystick();
    };

    refs.joystick.addEventListener('pointerup', releaseJoystick);
    refs.joystick.addEventListener('pointercancel', releaseJoystick);
    refs.joystick.addEventListener('lostpointercapture', releaseJoystick);
  }

  // Touch action buttons (DASH & FIRE) with per-pointerId capture for rock-solid multi-touch
  root.querySelectorAll('[data-touch]').forEach((btn) => {
    const key = btn.dataset.touch;
    let activePointerId = null;
    const onDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      if (e.pointerType === 'touch') setInputMode('touch');
      activePointerId = e.pointerId;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      btn.classList.add('is-active');
      if (key === 'dash') {
        inputState.dashJustPressed = true;
      } else if (key === 'fire') {
        touchHeld.fire = true;
        touchHeld.firePointerId = e.pointerId;
        inputState.fireJustPressed = true;
      }
    };
    const onUp = (e) => {
      if (activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) return;
      e.preventDefault();
      try {
        if (e.pointerId !== undefined && btn.hasPointerCapture?.(e.pointerId)) {
          btn.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore release errors
      }
      activePointerId = null;
      btn.classList.remove('is-active');
      if (key === 'fire') {
        touchHeld.fire = false;
        touchHeld.firePointerId = null;
      }
    };
    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('pointercancel', onUp);
    btn.addEventListener('lostpointercapture', onUp);
  });

  // Keyboard listener on window with focus/form safety
  function isTypingInForm(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function onKeyDown(e) {
    if (isTypingInForm(e.target)) return;
    const code = e.code;

    if (layerIosInstall && !layerIosInstall.hidden) {
      if (code === 'Escape') {
        e.preventDefault();
        closeIosModal();
      }
      return;
    }

    // Title screen Enter/Space start handshake (always active in fullscreen; in embedded, when focus is inside game or Enter/Space pressed on canvas/root)
    if (state.phase === 'title') {
      const canStartByKey = mode === 'fullscreen' || root.contains(document.activeElement);
      if (canStartByKey && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        handleStartGame();
        return;
      }
    }

    // Pause / Resume
    if ((code === 'Escape' || code === 'KeyP') && (state.phase === 'playing' || state.phase === 'paused')) {
      e.preventDefault();
      handleTogglePause();
      return;
    }

    // Quick mute, beat switch & restart during title, active, or paused runs
    if (code === 'KeyB' && !e.repeat) {
      const canUseBeatKey = mode === 'fullscreen' || state.phase === 'playing' || root.contains(document.activeElement);
      if (canUseBeatKey) {
        e.preventDefault();
        handleCycleBeat();
        return;
      }
    }

    if (state.phase === 'playing' || state.phase === 'paused') {
      if (code === 'KeyM') {
        audio.toggleMute();
        syncMuteUI();
        return;
      }
      if (code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        handleRestart();
        return;
      }
    }

    // Active play controls (Joystick / WASD movement; arrow keys replaced by analog joystick)
    if (state.phase === 'playing') {
      if (code === 'Space') {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (code === 'Space' || code === 'KeyJ') inputState.fireJustPressed = true;
        if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') inputState.dashJustPressed = true;
        if (code === 'Digit1') inputState.pendingWeaponId = 'pulse';
        if (code === 'Digit2') inputState.pendingWeaponId = 'scatter';
        if (code === 'Digit3') inputState.pendingWeaponId = 'rail';
      }
      keysPressed.add(code);
    }
  }

  function onKeyUp(e) {
    keysPressed.delete(e.code);
  }

  function onBlurOrHidden() {
    clearInputs();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlurOrHidden);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });

  // Main simulation & rendering loop with visibility & compositor hygiene
  let timerId = 0;
  let rafId = 0;
  let lastTs = 0;
  let destroyed = false;
  let isVisible = true;
  let needsStaticRedraw = true;

  let visibilityObserver = null;
  if (mode === 'embedded' && typeof IntersectionObserver !== 'undefined') {
    visibilityObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) needsStaticRedraw = true;
      },
      { threshold: 0.05 }
    );
    visibilityObserver.observe(root);
  }

  function scheduleNext(delayMs) {
    if (destroyed) return;
    if (delayMs > 0) {
      timerId = window.setTimeout(() => {
        if (!destroyed) rafId = requestAnimationFrame(frame);
      }, delayMs);
    } else if (renderer3d) {
      rafId = renderer3d.afterDraw(frame);
    } else {
      rafId = requestAnimationFrame(frame);
    }
  }

  function drawCurrentFrame(frameInput) {
    if (renderer3d) {
      renderer3d.render(state, frameInput);
    } else if (ctx) {
      const xform = renderGame(ctx, state, cssWidth, cssHeight, frameInput);
      if (xform) lastViewportTransform = xform;
    }
  }

  function frame(ts) {
    if (destroyed) return;
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    // Skip simulation/rendering when embedded arcade is offscreen and not actively playing
    if (mode === 'embedded' && !isVisible && state.phase !== 'playing') {
      scheduleNext(180);
      return;
    }

    // On paused or gameover modal states, avoid repainting static canvas 60x/sec
    if (state.phase === 'paused' || state.phase === 'gameover') {
      if (needsStaticRedraw) {
        drawCurrentFrame(null);
        needsStaticRedraw = false;
      }
      scheduleNext(140);
      return;
    }

    needsStaticRedraw = true;

    // Poll W3C Gamepad API (Xbox / PlayStation / Bluetooth phone & tablet controllers)
    let gpMoveX = 0;
    let gpMoveY = 0;
    let gpFireHeld = false;
    let gpFireJustPressed = false;
    let gpDashJustPressed = false;
    let gpWeaponId = null;
    const rawPads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (rawPads) {
      let activePad = null;
      for (let i = 0; i < rawPads.length; i++) {
        if (rawPads[i] && rawPads[i].connected) {
          activePad = rawPads[i];
          break;
        }
      }
      const gp = computeGamepadInput(activePad);
      if (gp.connected) {
        if (gp.active) setInputMode('gamepad');
        if (state.phase === 'title' && gp.startHeld && !gamepadPrev.start) {
          handleStartGame();
        } else if ((state.phase === 'playing' || state.phase === 'paused') && gp.pauseHeld && !gamepadPrev.pause) {
          handleTogglePause();
        }
        if (state.phase === 'playing') {
          gpMoveX = gp.moveX;
          gpMoveY = gp.moveY;
          gpFireHeld = gp.fireHeld;
          gpFireJustPressed = gp.fireHeld && !gamepadPrev.fire;
          gpDashJustPressed = gp.dashHeld && !gamepadPrev.dash;
          if (gp.weaponNextHeld && !gamepadPrev.weaponNext) {
            const idx = WEAPON_ORDER.indexOf(state.player.weaponId);
            gpWeaponId = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
          }
          if (gp.aimActive) {
            inputState.pointerActive = true;
            inputState.pointerX = state.player.x + gp.aimX * 180;
            inputState.pointerY = state.player.y + gp.aimY * 180;
          }
        }
        gamepadPrev.fire = gp.fireHeld;
        gamepadPrev.dash = gp.dashHeld;
        gamepadPrev.weaponNext = gp.weaponNextHeld;
        gamepadPrev.pause = gp.pauseHeld;
        gamepadPrev.start = gp.startHeld;
      }
    }

    const moveX = Math.abs(joystickState.x) >= Math.abs(gpMoveX) ? joystickState.x : gpMoveX;
    const moveY = Math.abs(joystickState.y) >= Math.abs(gpMoveY) ? joystickState.y : gpMoveY;

    const frameInput = {
      up: keysPressed.has('KeyW'),
      down: keysPressed.has('KeyS'),
      left: keysPressed.has('KeyA'),
      right: keysPressed.has('KeyD'),
      moveX,
      moveY,
      fireHeld: inputState.mouseDown || keysPressed.has('Space') || keysPressed.has('KeyJ') || touchHeld.fire || gpFireHeld,
      fireJustPressed: inputState.fireJustPressed || gpFireJustPressed,
      dashJustPressed: inputState.dashJustPressed || gpDashJustPressed,
      pointerActive: inputState.pointerActive,
      pointerX: inputState.pointerX,
      pointerY: inputState.pointerY,
      weaponId: inputState.pendingWeaponId || gpWeaponId,
    };

    // Consume single-frame edge flags
    inputState.fireJustPressed = false;
    inputState.dashJustPressed = false;
    inputState.pendingWeaponId = null;

    const t0 = performance.now();
    const events = stepSimulation(state, rawDt, frameInput);
    for (let i = 0; i < events.length; i++) {
      audio.playEvent(events[i]);
    }

    syncHud();
    drawCurrentFrame(frameInput);
    const renderMs = performance.now() - t0;

    // On WebGL 3D, always pace via fenceSync afterDraw on software GL (0ms delay), or full 60Hz on GPU
    if (renderer3d) {
      if (renderer3d.isSoftwareGl) {
        scheduleNext(0);
      } else {
        scheduleNext(state.phase === 'title' ? 24 : 0);
      }
    } else {
      scheduleNext(state.phase === 'title' ? 40 : renderMs > 5 ? 16 : 0);
    }
  }

  syncMapUI();
  syncMuteUI();
  syncBeatUI();
  syncHud();
  if (!renderer3d) {
    initRendererAssets(() => {
      needsStaticRedraw = true;
    });
  }

  // Support ?autostart=1&map=nairobi query parameters for instant play & reliable testing
  if (options.autostart || (mode === 'fullscreen' && urlParams.get('autostart') === '1')) {
    startRun(state, state.difficulty, state.mapId);
    hudCache.phase = null;
    syncHud();
  }

  drawCurrentFrame(null);
  rafId = requestAnimationFrame(frame);

  const api = {
    state,
    audio,
    start: handleStartGame,
    selectMap(nextMap) {
      selectMap(state, nextMap);
      syncMapUI();
      needsStaticRedraw = true;
      drawCurrentFrame(null);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      visibilityObserver?.disconnect();
      offline.destroy();
      audio.destroy?.();
      renderer3d?.dispose?.();
      canvas.removeEventListener('webglcontextlost', onWebglContextLost);
      canvas.removeEventListener('webglcontextrestored', onWebglContextRestored);
      window.removeEventListener('orientationchange', onViewportChange);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHidden);
    },
  };
  if (typeof window !== 'undefined' && mode === 'fullscreen') {
    window.__cbGame = api;
  }
  return api;
}
