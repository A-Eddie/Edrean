// Editorial Festive Season Controller — Fairy-Light Garland, Botanical Swag, Snowfall & Festive Song
// Pure helpers are exported for deterministic Node unit testing; browser side effects only run
// when `document` is present.

import { createFestiveAudioPlayer } from './festive-music.js';

export const FESTIVE_STORAGE_KEY = 'festiveMode';
export const SANTA_INTERVAL_MS = 60_000;
export const SANTA_INITIAL_DELAY_MS = 4_500;
export const SANTA_FLIGHT_MS = 9_500;
export const SANTA_IMAGE_SRC = '/src/assets/images/festive_santa_sleigh_1796195607422.jpg';

export function resolveInitialFestiveMode(savedValue = null) {
  if (savedValue === 'off') return 'off';
  return 'on';
}

export function createSantaScheduler(onAppear, options = {}) {
  const intervalMs = Math.max(1000, Number(options.intervalMs) || SANTA_INTERVAL_MS);
  const initialDelayMs = Math.max(0, Number(options.initialDelayMs ?? SANTA_INITIAL_DELAY_MS));
  const setTimeoutFn = options.setTimeoutFn || ((fn, ms) => setTimeout(fn, ms));
  const clearTimeoutFn = options.clearTimeoutFn || ((id) => clearTimeout(id));
  const setIntervalFn = options.setIntervalFn || ((fn, ms) => setInterval(fn, ms));
  const clearIntervalFn = options.clearIntervalFn || ((id) => clearInterval(id));

  let initialTimer = 0;
  let intervalTimer = 0;
  let running = false;

  function stop() {
    running = false;
    if (initialTimer) {
      clearTimeoutFn(initialTimer);
      initialTimer = 0;
    }
    if (intervalTimer) {
      clearIntervalFn(intervalTimer);
      intervalTimer = 0;
    }
  }

  function start() {
    if (running) return;
    running = true;
    if (initialDelayMs > 0) {
      initialTimer = setTimeoutFn(() => {
        initialTimer = 0;
        if (running) onAppear();
      }, initialDelayMs);
    }
    intervalTimer = setIntervalFn(() => {
      if (running) onAppear();
    }, intervalMs);
  }

  return {
    start,
    stop,
    isRunning: () => running,
    intervalMs,
  };
}

export function getTimeOfDayGreeting(hour) {
  const h = Number.isFinite(hour) ? hour : 12;
  if (h >= 5 && h < 12) return 'Good morning.';
  if (h >= 12 && h < 18) return 'Good afternoon.';
  if (h >= 18 && h < 22) return 'Good evening.';
  return 'Good night.';
}

export function formatFestiveGreeting(hour, isFestive = true) {
  const base = getTimeOfDayGreeting(hour);
  if (!isFestive) return base;
  const stem = base.replace(/\.$/, '');
  return `${stem} · Season's Greetings.`;
}

export function createSnowfield(count, width, height, rng = Math.random) {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const flakes = [];
  for (let i = 0; i < count; i++) {
    const isGold = rng() < 0.16;
    flakes.push({
      x: rng() * w,
      y: rng() * h,
      r: isGold ? 1.4 + rng() * 1.4 : 1.3 + rng() * 2.4,
      vy: 16 + rng() * 26,
      vx: -6 + rng() * 12,
      swayAmp: 8 + rng() * 16,
      swayFreq: 0.45 + rng() * 0.75,
      phase: rng() * Math.PI * 2,
      opacity: isGold ? 0.42 + rng() * 0.34 : 0.34 + rng() * 0.44,
      kind: isGold ? 'gold' : 'snow',
    });
  }
  return flakes;
}

export function stepSnowfield(flakes, dt, elapsed, width, height) {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    f.y += f.vy * safeDt;
    f.x += (f.vx + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * safeDt;
    if (f.y > h + 8) {
      f.y = -8;
      f.x = ((f.x % w) + w) % w;
    }
    if (f.x < -10) f.x = w + 10;
    else if (f.x > w + 10) f.x = -10;
  }
  return flakes;
}

function buildGarlandMarkup() {
  const bulbColors = ['gold', 'crimson', 'warm', 'pine', 'gold', 'warm', 'crimson', 'pine'];
  const bulbs = [];
  const needles = [];
  const count = 24;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = +(t * 1440).toFixed(1);
    // Gentle double-festoon catenary curve across 1440 viewBox
    const spanPos = (t * 4) % 1;
    const sag = 4 * spanPos * (1 - spanPos);
    const y = +(8 + sag * 16).toFixed(1);
    const color = bulbColors[i % bulbColors.length];
    const delay = ((i * 0.37) % 3.2).toFixed(2);

    // Subtle pine needle tufts along the wire
    needles.push(
      `<line class="festive-pine-needle" x1="${x}" y1="${y}" x2="${(x - 7).toFixed(1)}" y2="${(y - 5).toFixed(1)}" />`,
      `<line class="festive-pine-needle" x1="${x}" y1="${y}" x2="${(x + 7).toFixed(1)}" y2="${(y - 4).toFixed(1)}" />`
    );

    bulbs.push(
      `<rect class="festive-bulb-cap" x="${(x - 2).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="4" height="3.5" rx="1" />`,
      `<ellipse class="festive-bulb festive-bulb--${color}" cx="${x}" cy="${(y + 8.5).toFixed(1)}" rx="3.4" ry="4.6" style="animation-delay:${delay}s" />`
    );
  }

  return `
    <svg viewBox="0 0 1440 44" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path class="festive-wire" d="M0,8 Q180,40 360,8 Q540,40 720,8 Q900,40 1080,8 Q1260,40 1440,8" />
      <g>${needles.join('')}</g>
      <g>${bulbs.join('')}</g>
    </svg>
  `;
}

function buildPortraitSwagMarkup() {
  return `
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <g stroke-linecap="round" stroke-linejoin="round">
        <!-- Layered spruce evergreen boughs -->
        <path d="M18 24 C44 26, 74 36, 98 58" stroke="#18523f" stroke-width="3.2" />
        <path d="M98 58 C92 78, 92 94, 96 108" stroke="#18523f" stroke-width="2.8" />
        <path d="M32 24 L20 13 M44 26 L36 12 M56 30 L52 14 M68 35 L68 18 M80 42 L85 26 M89 50 L102 39" stroke="#246e55" stroke-width="2.4" />
        <path d="M38 29 L26 38 M52 34 L42 45 M66 40 L57 53 M78 48 L70 62 M94 68 L80 74 M94 82 L80 88 M95 95 L83 102" stroke="#144434" stroke-width="2.2" />
        <path d="M97 68 L111 62 M96 81 L110 78 M97 94 L109 94" stroke="#2d7d62" stroke-width="2.2" />
        <!-- Sculpted holly leaves -->
        <path d="M68 28 C78 16, 96 16, 102 28 C92 34, 82 40, 68 28 Z" fill="#1e664d" stroke="#113d2e" stroke-width="1.3" />
        <path d="M90 48 C104 42, 114 54, 108 68 C96 64, 88 58, 90 48 Z" fill="#25755a" stroke="#113d2e" stroke-width="1.3" />
        <!-- Burnished gold winter star ornament -->
        <path d="M52 24 L54.6 30.2 L61.2 30.8 L56.1 35.1 L57.6 41.6 L52 38.2 L46.4 41.6 L47.9 35.1 L42.8 30.8 L49.4 30.2 Z" fill="#eab658" stroke="#9e6d1c" stroke-width="1" />
        <!-- Holly berries cluster -->
        <circle cx="85" cy="40" r="5.6" fill="#b42c2e" />
        <circle cx="94" cy="45" r="5.2" fill="#982224" />
        <circle cx="86" cy="50" r="4.8" fill="#cb3b3d" />
        <circle cx="83.4" cy="38.2" r="1.4" fill="#ffd9d9" opacity="0.8" />
        <circle cx="92.5" cy="43.4" r="1.3" fill="#ffd9d9" opacity="0.75" />
        <circle cx="84.5" cy="48.5" r="1.2" fill="#ffd9d9" opacity="0.75" />
      </g>
    </svg>
  `;
}

function buildStarIconSvg() {
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="12" y1="2.5" x2="12" y2="21.5"></line>
      <line x1="2.5" y1="12" x2="21.5" y2="12"></line>
      <line x1="5.3" y1="5.3" x2="18.7" y2="18.7"></line>
      <line x1="18.7" y1="5.3" x2="5.3" y2="18.7"></line>
      <polyline points="9.5 4.8 12 7.2 14.5 4.8"></polyline>
      <polyline points="9.5 19.2 12 16.8 14.5 19.2"></polyline>
      <polyline points="4.8 9.5 7.2 12 4.8 14.5"></polyline>
      <polyline points="19.2 9.5 16.8 12 19.2 14.5"></polyline>
    </svg>
  `;
}

function buildMusicPlaySvg() {
  return `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5-11-6.5z" />
    </svg>
  `;
}

function buildMusicPauseSvg() {
  return `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
    </svg>
  `;
}

function buildMusicNextSvg() {
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="5 5 14 12 5 19 5 5" fill="currentColor" stroke="none" />
      <line x1="18" y1="5" x2="18" y2="19" />
    </svg>
  `;
}

function buildFooterNoteMarkup() {
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke="#eab658" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2.5 L14.4 8.6 L20.8 9.2 L15.8 13.4 L17.4 19.8 L12 16.4 L6.6 19.8 L8.2 13.4 L3.2 9.2 L9.6 8.6 Z" fill="rgba(234,182,88,0.25)"/>
    </svg>
    <span>Season's Greetings · Warm wishes for the festive season</span>
  `;
}

export function initFestiveExperience() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  let saved = null;
  try {
    saved = window.localStorage.getItem(FESTIVE_STORAGE_KEY);
  } catch {
    saved = null;
  }

  let mode = resolveInitialFestiveMode(saved);

  // 1. Mount overhead fairy-light garland
  let garland = document.querySelector('.festive-garland');
  if (!garland) {
    garland = document.createElement('div');
    garland.className = 'festive-garland';
    garland.setAttribute('aria-hidden', 'true');
    garland.innerHTML = buildGarlandMarkup();
    document.body.prepend(garland);
  }

  // 2. Mount delicate snowfall canvas
  let canvas = document.querySelector('.festive-snow-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'festive-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext('2d');

  // 3. Mount botanical corner swag on hero portrait (index.html)
  const heroImage = document.querySelector('.hero-image');
  if (heroImage && !heroImage.querySelector('.festive-portrait-swag')) {
    const swag = document.createElement('div');
    swag.className = 'festive-portrait-swag';
    swag.setAttribute('aria-hidden', 'true');
    swag.innerHTML = buildPortraitSwagMarkup();
    heroImage.appendChild(swag);
  }

  // 4. Mount seasonal footer greeting note (index.html)
  const footer = document.querySelector('footer');
  if (footer && !footer.querySelector('.festive-footer-note')) {
    const note = document.createElement('div');
    note.className = 'festive-footer-note';
    note.innerHTML = buildFooterNoteMarkup();
    footer.prepend(note);
  }

  // 5. Mount or wire Festive Mode toggle button
  let toggleBtn = document.getElementById('festiveToggle');
  if (!toggleBtn) {
    toggleBtn = document.createElement('button');
    toggleBtn.id = 'festiveToggle';
    toggleBtn.type = 'button';
    toggleBtn.className = 'festive-toggle';
    toggleBtn.innerHTML = buildStarIconSvg();

    const navActions = document.querySelector('.nav-actions');
    const topbarLinks = document.querySelector('.topbar-links');
    if (navActions) {
      navActions.prepend(toggleBtn);
    } else if (topbarLinks) {
      topbarLinks.appendChild(toggleBtn);
    } else {
      toggleBtn.classList.add('festive-corner-toggle');
      document.body.appendChild(toggleBtn);
    }
  } else if (!toggleBtn.innerHTML.trim()) {
    toggleBtn.innerHTML = buildStarIconSvg();
  }

  // 6. Mount compact festive song dock & polyphonic holiday audio engine
  let musicDock = document.querySelector('.festive-music-dock');
  if (!musicDock) {
    musicDock = document.createElement('aside');
    musicDock.className = 'festive-music-dock';
    musicDock.setAttribute('role', 'region');
    musicDock.setAttribute('aria-label', 'Festive song player');
    musicDock.dataset.playing = 'false';
    musicDock.innerHTML = `
      <button id="festiveMusicToggle" class="festive-music-btn" type="button" aria-pressed="false" aria-label="Play festive song">
        ${buildMusicPlaySvg()}
      </button>
      <div class="festive-music-meta">
        <span class="festive-music-bars" aria-hidden="true"><span></span><span></span><span></span></span>
        <span id="festiveTrackTitle" class="festive-music-title">Jingle Bells</span>
      </div>
      <button id="festiveMusicNext" class="festive-music-next" type="button" aria-label="Next festive song" title="Next festive song">
        ${buildMusicNextSvg()}
      </button>
    `;
    document.body.appendChild(musicDock);
  }

  const musicToggleBtn = musicDock.querySelector('#festiveMusicToggle');
  const musicNextBtn = musicDock.querySelector('#festiveMusicNext');
  const musicTitleEl = musicDock.querySelector('#festiveTrackTitle');

  function syncMusicUi(state) {
    const isAudiblyPlaying = Boolean(state.playing && !state.duckedByGame && mode === 'on');
    musicDock.dataset.playing = String(isAudiblyPlaying);
    document.documentElement.dataset.festiveMusic = isAudiblyPlaying ? 'playing' : 'paused';
    if (musicTitleEl) {
      musicTitleEl.textContent = state.title;
      musicTitleEl.title = `${state.title} — ${state.subtitle}`;
    }
    if (musicToggleBtn) {
      musicToggleBtn.innerHTML = isAudiblyPlaying ? buildMusicPauseSvg() : buildMusicPlaySvg();
      musicToggleBtn.setAttribute('aria-pressed', String(isAudiblyPlaying));
      musicToggleBtn.setAttribute(
        'aria-label',
        isAudiblyPlaying ? `Pause festive song: ${state.title}` : `Play festive song: ${state.title}`
      );
      musicToggleBtn.title = isAudiblyPlaying ? `Pause ${state.title}` : `Play ${state.title}`;
    }
  }

  const musicPlayer = createFestiveAudioPlayer(syncMusicUi);
  syncMusicUi(musicPlayer.getState());

  musicToggleBtn?.addEventListener('click', (event) => {
    event.stopPropagation();
    if (mode !== 'on') return;
    musicPlayer.toggle();
  });

  musicNextBtn?.addEventListener('click', (event) => {
    event.stopPropagation();
    if (mode !== 'on') return;
    musicPlayer.nextTrack();
  });

  // Polite first-gesture unlock so festive song accompanies browsing as soon as the user interacts
  function handleFirstGesture(event) {
    const target = event.target;
    if (
      target instanceof Element &&
      (target.closest('.festive-music-dock') ||
        target.closest('#festiveToggle') ||
        target.closest('#cb-embed-root') ||
        target.closest('.cb-arena'))
    ) {
      return;
    }
    window.removeEventListener('pointerdown', handleFirstGesture, true);
    window.removeEventListener('keydown', handleFirstGesture, true);
    musicPlayer.unlockFromGesture(mode === 'on');
  }
  window.addEventListener('pointerdown', handleFirstGesture, true);
  window.addEventListener('keydown', handleFirstGesture, true);

  // Coordinate with Circuit Breaker game soundtrack so the two never clash
  function handleGameAudio(event) {
    musicPlayer.setDuckedByGame(Boolean(event?.detail?.active));
  }
  window.addEventListener('cb-game-audio', handleGameAudio);

  // 7. Mount Santa Sleigh 60-second sky flyby with generated artwork & Ho-Ho-Ho sleigh-bell audio
  let santaEl = document.querySelector('.festive-santa-flyby');
  if (!santaEl) {
    santaEl = document.createElement('figure');
    santaEl.className = 'festive-santa-flyby';
    santaEl.dataset.testid = 'festive-santa';
    santaEl.dataset.flying = 'false';
    santaEl.setAttribute('aria-hidden', 'true');
    santaEl.innerHTML = `
      <div class="festive-santa-card">
        <img
          src="${SANTA_IMAGE_SRC}"
          alt="Santa Claus waving from his sleigh pulled by reindeer across a starry winter night sky"
          referrerpolicy="no-referrer"
          loading="eager"
          decoding="async"
        />
        <figcaption class="festive-santa-caption">Ho, Ho, Ho! · Season's Greetings</figcaption>
      </div>
    `;
    document.body.appendChild(santaEl);
  }

  let santaFlightTimer = 0;
  let santaSoundPendingOnGesture = false;

  function stopSantaFlyby() {
    if (santaFlightTimer) {
      window.clearTimeout(santaFlightTimer);
      santaFlightTimer = 0;
    }
    if (santaEl) {
      santaEl.classList.remove('is-flying');
      santaEl.dataset.flying = 'false';
    }
  }

  function triggerSantaFlyby({ playSound = true } = {}) {
    if (mode !== 'on' || document.hidden || reduceMotionQuery?.matches) return false;
    if (!santaEl) return false;

    stopSantaFlyby();
    // Force reflow so re-triggering replays the right-to-left sleigh flight smoothly
    void santaEl.offsetWidth;
    santaEl.classList.add('is-flying');
    santaEl.dataset.flying = 'true';

    if (playSound) {
      const played = musicPlayer.playSantaSound();
      if (!played) santaSoundPendingOnGesture = true;
    }

    santaFlightTimer = window.setTimeout(() => {
      santaFlightTimer = 0;
      if (santaEl) {
        santaEl.classList.remove('is-flying');
        santaEl.dataset.flying = 'false';
      }
      santaSoundPendingOnGesture = false;
    }, SANTA_FLIGHT_MS);
    return true;
  }

  santaEl.addEventListener('click', (event) => {
    event.stopPropagation();
    if (mode !== 'on') return;
    musicPlayer.playSantaSound();
  });

  const santaScheduler = createSantaScheduler(() => {
    triggerSantaFlyby({ playSound: true });
  }, {
    intervalMs: SANTA_INTERVAL_MS,
    initialDelayMs: SANTA_INITIAL_DELAY_MS,
  });

  // If Santa was mid-flight before audio unlocked, play his cheerful sleigh chime on first user interaction
  const originalUnlock = musicPlayer.unlockFromGesture;
  musicPlayer.unlockFromGesture = (isFestiveOn) => {
    originalUnlock(isFestiveOn);
    if (santaSoundPendingOnGesture && isFestiveOn && santaEl?.dataset.flying === 'true') {
      santaSoundPendingOnGesture = false;
      musicPlayer.playSantaSound();
    }
  };

  // 8. Snowfall animation engine (lightweight, pauseable, reduced-motion safe)
  const reduceMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;
  let viewportW = window.innerWidth || 1280;
  let viewportH = window.innerHeight || 800;
  let flakes = [];

  function resizeCanvas() {
    viewportW = Math.max(320, window.innerWidth || 1280);
    viewportH = Math.max(320, window.innerHeight || 800);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(viewportW * dpr);
    canvas.height = Math.round(viewportH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const targetCount = viewportW < 640 ? 26 : 52;
    if (flakes.length !== targetCount) {
      flakes = createSnowfield(targetCount, viewportW, viewportH);
    }
  }

  function drawSnow() {
    ctx.clearRect(0, 0, viewportW, viewportH);
    const isDark = document.documentElement.dataset.theme === 'dark';
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      ctx.beginPath();
      if (f.kind === 'gold') {
        // Subtle 4-point champagne-gold star glint
        const s = f.r * 1.45;
        ctx.fillStyle = isDark
          ? `rgba(248, 214, 128, ${f.opacity.toFixed(2)})`
          : `rgba(198, 146, 46, ${(f.opacity * 0.92).toFixed(2)})`;
        ctx.moveTo(f.x, f.y - s);
        ctx.quadraticCurveTo(f.x, f.y, f.x + s, f.y);
        ctx.quadraticCurveTo(f.x, f.y, f.x, f.y + s);
        ctx.quadraticCurveTo(f.x, f.y, f.x - s, f.y);
        ctx.quadraticCurveTo(f.x, f.y, f.x, f.y - s);
        ctx.fill();
      } else {
        // Crisp frosted snowflake visible on both ivory light mode & dark slate
        ctx.fillStyle = isDark
          ? `rgba(244, 249, 255, ${f.opacity.toFixed(2)})`
          : `rgba(116, 148, 174, ${(f.opacity * 0.78).toFixed(2)})`;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        if (!isDark && f.r > 2.2) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(f.opacity * 0.85).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(f.x - f.r * 0.25, f.y - f.r * 0.25, f.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function stopSnow() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    ctx.clearRect(0, 0, viewportW, viewportH);
  }

  function tickSnow(now) {
    if (mode !== 'on' || document.hidden || reduceMotionQuery?.matches) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? (now - lastTime) / 1000 : 1 / 60;
    lastTime = now;
    elapsed += Math.min(0.05, Math.max(0, dt));
    stepSnowfield(flakes, dt, elapsed, viewportW, viewportH);
    drawSnow();
    rafId = window.requestAnimationFrame(tickSnow);
  }

  function startSnow() {
    if (mode !== 'on' || reduceMotionQuery?.matches || document.hidden) {
      stopSnow();
      return;
    }
    resizeCanvas();
    drawSnow();
    if (!rafId) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tickSnow);
    }
  }

  function syncGreeting() {
    const timeGreeting = document.getElementById('timeGreeting');
    if (timeGreeting) {
      timeGreeting.textContent = formatFestiveGreeting(new Date().getHours(), mode === 'on');
    }
    const donateEyebrow = document.getElementById('donateEyebrow');
    if (donateEyebrow) {
      donateEyebrow.textContent =
        mode === 'on' ? 'Festive Season · M-Pesa Express' : 'Support · M-Pesa Express';
    }
  }

  function applyMode(nextMode, persist = true) {
    mode = nextMode === 'off' ? 'off' : 'on';
    const isOn = mode === 'on';
    document.documentElement.dataset.festive = mode;
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(isOn));
      toggleBtn.setAttribute('aria-label', isOn ? 'Disable festive decorations' : 'Enable festive decorations');
      toggleBtn.title = isOn ? 'Turn off festive decorations' : 'Turn on festive decorations';
    }
    if (musicDock) {
      musicDock.setAttribute('aria-hidden', String(!isOn));
    }
    syncGreeting();
    if (persist) {
      try {
        window.localStorage.setItem(FESTIVE_STORAGE_KEY, mode);
      } catch {
        // ignore storage quota errors
      }
    }
    if (isOn) {
      startSnow();
      if (!reduceMotionQuery?.matches && !document.hidden) {
        santaScheduler.start();
      }
      const audioState = musicPlayer.getState();
      if (audioState.unlocked && audioState.enabledPref === 'on' && !audioState.playing) {
        musicPlayer.play(false);
      } else {
        syncMusicUi(audioState);
      }
    } else {
      stopSnow();
      santaScheduler.stop();
      stopSantaFlyby();
      musicPlayer.pause(false);
    }
  }

  toggleBtn.addEventListener('click', () => {
    applyMode(mode === 'on' ? 'off' : 'on', true);
  });

  window.addEventListener('resize', () => {
    if (mode === 'on') {
      resizeCanvas();
      drawSnow();
    }
  });

  document.addEventListener('visibilitychange', () => {
    musicPlayer.setTabHidden(document.hidden);
    if (document.hidden) {
      santaScheduler.stop();
      stopSantaFlyby();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (mode === 'on') {
      startSnow();
      if (!reduceMotionQuery?.matches) santaScheduler.start();
    }
  });

  // Apply initial state immediately
  applyMode(mode, false);

  const api = {
    getMode: () => mode,
    setMode: (next) => applyMode(next, true),
    music: musicPlayer,
    triggerSanta: () => triggerSantaFlyby({ playSound: true }),
    destroy() {
      stopSnow();
      santaScheduler.stop();
      stopSantaFlyby();
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
      window.removeEventListener('cb-game-audio', handleGameAudio);
      musicPlayer.destroy();
    },
  };

  window.__festive = api;
  return api;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initFestiveExperience(), { once: true });
  } else {
    initFestiveExperience();
  }
}
