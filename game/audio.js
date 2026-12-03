// Circuit Breaker — Procedural Web Audio API SFX & Trending Song Beats Sequencer
// 100% offline-safe procedural synthesis: zero external audio URLs or 404s.
// Features lookahead 16th-note beat scheduler (Amapiano Pulse, Drift 808 Phonk, Cyber Overdrive)
// synced dynamically to game phase, wave, combo, pause, and mute states.

import {
  BEAT_TRACKS,
  DEFAULT_BEAT_TRACK,
  getBeatTrack,
  getNextBeatTrackId,
  midiToFreq,
  getStepDurationSeconds,
  getBeatLayerState,
} from './beats.js';

const STORAGE_MUTE_KEY = 'cb_audio_muted';
const STORAGE_BEAT_KEY = 'cb_beat_track_v1';

function createDistortionCurve(amount = 18) {
  const samples = 256;
  const curve = new Float32Array(samples);
  const k = amount;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export function createGameAudio() {
  let ctx = null;
  let masterCompressor = null;
  let sfxBus = null;
  let musicBus = null;
  let musicFilter = null;
  let noiseBuffer = null;
  let distortionCurve = null;

  let muted = false;
  let trackId = DEFAULT_BEAT_TRACK;
  let unlocked = false;

  // Dynamic game state for beat responsiveness
  let gameState = {
    phase: 'title',
    wave: 1,
    combo: 1,
  };

  // Lookahead scheduler state
  let schedulerTimer = 0;
  let currentStep = 0;
  let nextStepTime = 0;
  let isPlayingLoop = false;

  try {
    muted = localStorage.getItem(STORAGE_MUTE_KEY) === '1';
    const savedBeat = localStorage.getItem(STORAGE_BEAT_KEY);
    if (savedBeat && BEAT_TRACKS[savedBeat]) {
      trackId = savedBeat;
    }
  } catch {
    muted = false;
    trackId = DEFAULT_BEAT_TRACK;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
          masterCompressor = ctx.createDynamicsCompressor();
          masterCompressor.threshold.value = -14;
          masterCompressor.knee.value = 18;
          masterCompressor.ratio.value = 4;
          masterCompressor.attack.value = 0.005;
          masterCompressor.release.value = 0.14;
          masterCompressor.connect(ctx.destination);

          sfxBus = ctx.createGain();
          sfxBus.gain.value = 0.92;
          sfxBus.connect(masterCompressor);

          musicFilter = ctx.createBiquadFilter();
          musicFilter.type = 'lowpass';
          musicFilter.frequency.value = 2200;
          musicFilter.Q.value = 0.7;

          musicBus = ctx.createGain();
          musicBus.gain.value = 0.34;
          musicFilter.connect(musicBus);
          musicBus.connect(masterCompressor);

          // Shared 1.5s white-noise buffer for snares, hats, claps, and shakers
          const sampleRate = ctx.sampleRate || 44100;
          const length = Math.floor(sampleRate * 1.5);
          noiseBuffer = ctx.createBuffer(1, length, sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          distortionCurve = createDistortionCurve(24);
        } catch {
          return null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function jitter(base) {
    return base * (0.92 + Math.random() * 0.16);
  }

  // ── SFX SYNTHESIS ──
  function tone({
    type = 'triangle',
    startFreq = 440,
    endFreq = 220,
    duration = 0.09,
    gain = 0.08,
    delay = 0,
  }) {
    const audio = ensureContext();
    if (!audio || !sfxBus) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  function duckMusicBriefly(duration = 0.22) {
    if (!ctx || !musicBus || muted) return;
    const now = ctx.currentTime;
    const layers = getBeatLayerState(gameState.phase, gameState.wave, gameState.combo);
    const targetGain = layers.active ? 0.34 * layers.gain : 0.0001;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setTargetAtTime(targetGain * 0.35, now, 0.012);
    musicBus.gain.setTargetAtTime(targetGain, now + 0.05, duration * 0.45);
  }

  // ── TRENDING BEAT INSTRUMENTS ──
  function playKick(time, velocity = 1, punchy = true) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    const startF = punchy ? 148 : 118;
    const endF = punchy ? 42 : 38;
    osc.frequency.setValueAtTime(startF, time);
    osc.frequency.exponentialRampToValueAtTime(endF, time + 0.09);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.68 * velocity, time + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(amp);
    amp.connect(musicFilter);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  function playSnareClap(time, velocity = 1, style = 'trap') {
    if (!noiseBuffer) return;
    // Filtered noise burst
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = style === 'trap' ? 1950 : 1450;
    filter.Q.value = style === 'trap' ? 1.1 : 0.8;

    const amp = ctx.createGain();
    const dur = style === 'gated' ? 0.2 : 0.14;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.36 * velocity, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(musicFilter);
    src.start(time);
    src.stop(time + dur + 0.02);

    // Body snap tone
    const body = ctx.createOscillator();
    const bAmp = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(style === 'trap' ? 235 : 195, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.06);
    bAmp.gain.setValueAtTime(0.24 * velocity, time);
    bAmp.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    body.connect(bAmp);
    bAmp.connect(musicFilter);
    body.start(time);
    body.stop(time + 0.085);
  }

  function playHat(time, velocity = 0.6, open = false) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;

    const amp = ctx.createGain();
    const dur = open ? 0.14 : 0.042;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.16 * velocity, time + 0.002);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(hp);
    hp.connect(amp);
    amp.connect(musicFilter);
    src.start(time);
    src.stop(time + dur + 0.015);
  }

  function playShaker(time, velocity = 0.5) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5400;
    bp.Q.value = 1.6;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.13 * velocity, time + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.058);

    src.connect(bp);
    bp.connect(amp);
    amp.connect(musicFilter);
    src.start(time);
    src.stop(time + 0.07);
  }

  function playRim(time, velocity = 0.7) {
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, time);
    osc.frequency.exponentialRampToValueAtTime(340, time + 0.032);
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 2.4;
    amp.gain.setValueAtTime(0.24 * velocity, time);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);

    osc.connect(bp);
    bp.connect(amp);
    amp.connect(musicFilter);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  // Authentic Amapiano Log Drum: woody transient + pitch-dropped sub thump
  function playLogDrum(time, midi, dur = 0.24, velocity = 0.9) {
    const freq = midiToFreq(midi);
    const sub = ctx.createOscillator();
    const click = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    const amp = ctx.createGain();

    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 1.95, time);
    sub.frequency.exponentialRampToValueAtTime(freq, time + 0.035);

    click.type = 'triangle';
    click.frequency.setValueAtTime(freq * 3.0, time);
    click.frequency.exponentialRampToValueAtTime(freq * 1.5, time + 0.028);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.32, time);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    if (distortionCurve) shaper.curve = distortionCurve;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.55 * velocity, time + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    sub.connect(shaper);
    click.connect(clickGain);
    clickGain.connect(shaper);
    shaper.connect(amp);
    amp.connect(musicFilter);

    sub.start(time);
    click.start(time);
    sub.stop(time + dur + 0.02);
    click.stop(time + 0.06);
  }

  // Saturated Drift Phonk 808 Sub Bass
  function play808Bass(time, midi, dur = 0.34, velocity = 0.95) {
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.35, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);

    if (distortionCurve) shaper.curve = distortionCurve;
    lp.type = 'lowpass';
    lp.frequency.value = 360;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.62 * velocity, time + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(shaper);
    shaper.connect(lp);
    lp.connect(amp);
    amp.connect(musicFilter);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // Iconic Phonk 808 Cowbell Melody (dual detuned square oscillators -> tight bandpass)
  function playCowbell(time, midi, dur = 0.16, velocity = 0.72) {
    const baseFreq = midiToFreq(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = 'square';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(baseFreq, time);
    osc2.frequency.setValueAtTime(baseFreq * 1.498, time); // classic metallic fifth ratio

    bp.type = 'bandpass';
    bp.frequency.value = baseFreq * 1.45;
    bp.Q.value = 2.6;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.24 * velocity, time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(amp);
    amp.connect(musicFilter);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  function playSynthBass(time, midi, dur = 0.13, velocity = 0.78) {
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(960, time);
    lp.frequency.exponentialRampToValueAtTime(220, time + dur);
    lp.Q.value = 2.5;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.32 * velocity, time + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(amp);
    amp.connect(musicFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  function playChordStab(time, midis, style = 'rhodes', velocity = 0.5) {
    if (!midis || !midis.length) return;
    const dur = style === 'rhodes' ? 0.65 : style === 'supersaw' ? 0.52 : 0.42;
    const gainPerNote = (style === 'rhodes' ? 0.095 : 0.068) * velocity;

    for (let i = 0; i < midis.length; i++) {
      const freq = midiToFreq(midis[i]);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = style === 'rhodes' ? 'sine' : style === 'supersaw' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      if (style === 'supersaw') {
        osc.detune.setValueAtTime((i % 2 === 0 ? -7 : 7), time);
      }

      amp.gain.setValueAtTime(0.0001, time);
      amp.gain.linearRampToValueAtTime(gainPerNote, time + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(amp);
      amp.connect(musicFilter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  function playLeadPluck(time, midi, dur = 0.16, style = 'rhodes', velocity = 0.55) {
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();
    osc.type = style === 'supersaw' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(style === 'supersaw' ? 3200 : 1850, time);
    lp.frequency.exponentialRampToValueAtTime(620, time + dur);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.14 * velocity, time + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(amp);
    amp.connect(musicFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // ── LOOKAHEAD STEP SCHEDULER ──
  function scheduleStep(stepIndex, stepTime) {
    const track = getBeatTrack(trackId);
    if (!track || track.id === 'off') return;
    const layers = getBeatLayerState(gameState.phase, gameState.wave, gameState.combo);
    if (!layers.active) return;

    const stepDur = getStepDurationSeconds(track.bpm);
    const swingOffset = stepIndex % 2 === 1 ? stepDur * (track.swing || 0) : 0;
    const t = stepTime + swingOffset;

    // Smoothly track dynamic filter and gain targets
    if (musicFilter && musicBus) {
      musicFilter.frequency.setTargetAtTime(layers.filterHz, t, 0.09);
      musicBus.gain.setTargetAtTime(0.34 * layers.gain, t, 0.08);
    }

    // Chords play in both title groove and active combat
    const chordNotes = track.chords?.[stepIndex];
    if (chordNotes) {
      playChordStab(t, chordNotes, track.chordStyle, layers.dropDrums ? 0.9 : 0.65);
    }

    // Shakers / subtle pulse on title screen; full drums when playing
    const shakerVel = track.shaker?.[stepIndex] || 0;
    if (shakerVel > 0) {
      playShaker(t, shakerVel * (layers.dropDrums ? 1 : 0.6));
    }

    if (!layers.dropDrums) {
      // Mellow title groove: soft filtered kick on downbeats + light rim
      if (stepIndex % 8 === 0 && track.kick?.[stepIndex]) {
        playKick(t, 0.45, false);
      }
      if (track.rim?.[stepIndex]) {
        playRim(t, 0.42);
      }
      return;
    }

    // Full driving beat during gameplay!
    if (track.kick?.[stepIndex]) {
      playKick(t, track.kick[stepIndex], track.id !== 'afro');
    }
    if (track.snare?.[stepIndex]) {
      const style = track.id === 'synth' ? 'gated' : 'trap';
      playSnareClap(t, track.snare[stepIndex], style);
    }
    if (track.rim?.[stepIndex]) {
      playRim(t, track.rim[stepIndex]);
    }
    const hatVel = track.hat?.[stepIndex] || 0;
    if (hatVel > 0 && (layers.extraHats || stepIndex % 2 === 0)) {
      const isOpen = stepIndex === 14 || stepIndex === 30;
      playHat(t, hatVel, isOpen && layers.extraHats);
    }

    if (track.logDrum?.[stepIndex]) {
      playLogDrum(t, track.logDrum[stepIndex], stepDur * 1.9, 0.92);
    }
    if (track.bass808?.[stepIndex]) {
      play808Bass(t, track.bass808[stepIndex], stepDur * 3.1, 0.95);
    }
    if (track.bassSynth?.[stepIndex]) {
      playSynthBass(t, track.bassSynth[stepIndex], stepDur * 0.92, 0.82);
    }
    if (track.cowbell?.[stepIndex]) {
      playCowbell(t, track.cowbell[stepIndex], stepDur * 1.35, layers.leadBoost ? 0.85 : 0.68);
    }
    if (track.lead?.[stepIndex] && layers.leadBoost) {
      playLeadPluck(t, track.lead[stepIndex], stepDur * 1.5, track.chordStyle, 0.65);
    }
  }

  function tickScheduler() {
    if (!ctx || muted || !isPlayingLoop || trackId === 'off') return;
    const layers = getBeatLayerState(gameState.phase, gameState.wave, gameState.combo);
    if (!layers.active) {
      stopBeatLoop();
      return;
    }

    const track = getBeatTrack(trackId);
    const stepDur = getStepDurationSeconds(track.bpm);
    const lookahead = 0.11;

    // Catch up cleanly if browser tab was backgrounded
    if (nextStepTime < ctx.currentTime - 0.25) {
      nextStepTime = ctx.currentTime + 0.03;
    }

    while (nextStepTime < ctx.currentTime + lookahead) {
      scheduleStep(currentStep, nextStepTime);
      nextStepTime += stepDur;
      currentStep = (currentStep + 1) % 32;
    }
  }

  function startBeatLoop() {
    if (muted || !unlocked || trackId === 'off') return;
    const layers = getBeatLayerState(gameState.phase, gameState.wave, gameState.combo);
    if (!layers.active) return;

    const audio = ensureContext();
    if (!audio) return;
    if (isPlayingLoop) return;

    isPlayingLoop = true;
    nextStepTime = audio.currentTime + 0.04;
    if (musicBus) {
      musicBus.gain.cancelScheduledValues(audio.currentTime);
      musicBus.gain.setTargetAtTime(0.34 * layers.gain, audio.currentTime, 0.05);
    }
    if (typeof window !== 'undefined') {
      schedulerTimer = window.setInterval(tickScheduler, 25);
      window.dispatchEvent(new CustomEvent('cb-game-audio', { detail: { active: true } }));
    }
  }

  function stopBeatLoop() {
    const wasPlaying = isPlayingLoop;
    isPlayingLoop = false;
    if (schedulerTimer && typeof window !== 'undefined') {
      window.clearInterval(schedulerTimer);
      schedulerTimer = 0;
    }
    if (wasPlaying && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cb-game-audio', { detail: { active: false } }));
    }
    if (ctx && musicBus) {
      const now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setTargetAtTime(0.0001, now, 0.03);
    }
  }

  function reconcileMusicLoop() {
    const layers = getBeatLayerState(gameState.phase, gameState.wave, gameState.combo);
    if (!unlocked || muted || trackId === 'off' || !layers.active) {
      stopBeatLoop();
    } else {
      startBeatLoop();
    }
  }

  function playEvent(ev) {
    if (muted || !ev) return;
    switch (ev.type) {
      case 'shoot':
        if (ev.weaponId === 'rail') {
          tone({ type: 'sawtooth', startFreq: jitter(780), endFreq: 160, duration: 0.16, gain: 0.095 });
          tone({ type: 'sine', startFreq: jitter(1320), endFreq: 420, duration: 0.11, gain: 0.055 });
        } else if (ev.weaponId === 'scatter') {
          tone({ type: 'triangle', startFreq: jitter(340), endFreq: 110, duration: 0.12, gain: 0.09 });
          tone({ type: 'square', startFreq: jitter(220), endFreq: 95, duration: 0.08, gain: 0.045 });
        } else {
          tone({ type: 'triangle', startFreq: jitter(580), endFreq: 240, duration: 0.075, gain: 0.065 });
        }
        break;

      case 'hit':
        tone({ type: 'square', startFreq: jitter(260), endFreq: 130, duration: 0.055, gain: 0.05 });
        break;

      case 'shield_block':
        tone({ type: 'sine', startFreq: jitter(1140), endFreq: 860, duration: 0.09, gain: 0.075 });
        tone({ type: 'triangle', startFreq: jitter(1620), endFreq: 1200, duration: 0.07, gain: 0.045, delay: 0.015 });
        break;

      case 'kill':
        tone({ type: 'sawtooth', startFreq: jitter(240), endFreq: 68, duration: 0.16, gain: 0.095 });
        tone({ type: 'triangle', startFreq: jitter(520), endFreq: 740, duration: 0.09, gain: 0.05, delay: 0.03 });
        break;

      case 'dash':
        tone({ type: 'sine', startFreq: jitter(280), endFreq: 660, duration: 0.11, gain: 0.07 });
        break;

      case 'telegraph':
        tone({
          type: 'sine',
          startFreq: ev.enemyType === 'charger' ? 240 : 480,
          endFreq: ev.enemyType === 'charger' ? 420 : 880,
          duration: 0.18,
          gain: 0.045,
        });
        break;

      case 'enemy_fire':
        tone({ type: 'sawtooth', startFreq: jitter(420), endFreq: 180, duration: 0.09, gain: 0.05 });
        break;

      case 'charger_lunge':
        tone({ type: 'sawtooth', startFreq: jitter(190), endFreq: 90, duration: 0.16, gain: 0.07 });
        break;

      case 'pickup':
        if (ev.kind === 'warhead') {
          tone({ type: 'triangle', startFreq: 520, endFreq: 780, duration: 0.11, gain: 0.085 });
          tone({ type: 'sine', startFreq: 780, endFreq: 1170, duration: 0.15, gain: 0.075, delay: 0.065 });
        } else if (ev.kind === 'repair') {
          tone({ type: 'sine', startFreq: 440, endFreq: 660, duration: 0.11, gain: 0.075 });
          tone({ type: 'sine', startFreq: 660, endFreq: 880, duration: 0.14, gain: 0.065, delay: 0.07 });
        } else {
          tone({ type: 'triangle', startFreq: jitter(620), endFreq: 930, duration: 0.1, gain: 0.07 });
        }
        break;

      case 'task_target_hit':
        tone({ type: 'sawtooth', startFreq: jitter(310), endFreq: 145, duration: 0.07, gain: 0.06 });
        tone({ type: 'triangle', startFreq: jitter(840), endFreq: 520, duration: 0.05, gain: 0.04 });
        break;

      case 'task_target_destroyed':
        duckMusicBriefly(0.24);
        tone({ type: 'sawtooth', startFreq: 210, endFreq: 54, duration: 0.24, gain: 0.12 });
        tone({ type: 'square', startFreq: 420, endFreq: 110, duration: 0.18, gain: 0.07, delay: 0.025 });
        tone({ type: 'triangle', startFreq: 640, endFreq: 960, duration: 0.12, gain: 0.06, delay: 0.07 });
        break;

      case 'task_complete':
        duckMusicBriefly(0.38);
        tone({ type: 'triangle', startFreq: 440, endFreq: 440, duration: 0.11, gain: 0.085 });
        tone({ type: 'triangle', startFreq: 554.37, endFreq: 554.37, duration: 0.11, gain: 0.085, delay: 0.08 });
        tone({ type: 'triangle', startFreq: 659.25, endFreq: 659.25, duration: 0.12, gain: 0.09, delay: 0.16 });
        tone({ type: 'sine', startFreq: 880, endFreq: 880, duration: 0.22, gain: 0.095, delay: 0.24 });
        break;

      case 'player_hurt':
        duckMusicBriefly(0.32);
        tone({ type: 'sawtooth', startFreq: 185, endFreq: 52, duration: 0.22, gain: 0.13 });
        tone({ type: 'square', startFreq: 110, endFreq: 44, duration: 0.18, gain: 0.08, delay: 0.02 });
        break;

      case 'wave_clear':
        duckMusicBriefly(0.35);
        tone({ type: 'triangle', startFreq: 392, endFreq: 392, duration: 0.11, gain: 0.08 });
        tone({ type: 'triangle', startFreq: 493.88, endFreq: 493.88, duration: 0.11, gain: 0.08, delay: 0.09 });
        tone({ type: 'triangle', startFreq: 587.33, endFreq: 587.33, duration: 0.18, gain: 0.09, delay: 0.18 });
        break;

      case 'victory':
        stopBeatLoop();
        tone({ type: 'triangle', startFreq: 440, endFreq: 440, duration: 0.13, gain: 0.09 });
        tone({ type: 'triangle', startFreq: 554.37, endFreq: 554.37, duration: 0.13, gain: 0.09, delay: 0.11 });
        tone({ type: 'triangle', startFreq: 659.25, endFreq: 659.25, duration: 0.14, gain: 0.09, delay: 0.22 });
        tone({ type: 'sine', startFreq: 880, endFreq: 880, duration: 0.28, gain: 0.1, delay: 0.34 });
        break;

      case 'defeat_start':
      case 'gameover':
        stopBeatLoop();
        if (ev.type === 'defeat_start') {
          tone({ type: 'sawtooth', startFreq: 210, endFreq: 55, duration: 0.36, gain: 0.12 });
          tone({ type: 'triangle', startFreq: 165, endFreq: 72, duration: 0.38, gain: 0.085, delay: 0.12 });
        }
        break;

      default:
        break;
    }
  }

  return {
    unlock() {
      unlocked = true;
      ensureContext();
      reconcileMusicLoop();
    },
    isMuted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, muted ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      reconcileMusicLoop();
      return muted;
    },
    toggleMute() {
      return this.setMuted(!muted);
    },
    getBeatTrack() {
      return getBeatTrack(trackId);
    },
    setBeatTrack(nextId) {
      if (!BEAT_TRACKS[nextId]) return getBeatTrack(trackId);
      trackId = nextId;
      currentStep = 0;
      try {
        localStorage.setItem(STORAGE_BEAT_KEY, trackId);
      } catch {
        // ignore storage errors
      }
      if (unlocked && !muted) {
        stopBeatLoop();
        reconcileMusicLoop();
      }
      return getBeatTrack(trackId);
    },
    cycleBeatTrack() {
      return this.setBeatTrack(getNextBeatTrackId(trackId));
    },
    syncGameState(nextState = {}) {
      const prevPhase = gameState.phase;
      gameState = {
        phase: nextState.phase ?? gameState.phase,
        wave: nextState.wave ?? gameState.wave,
        combo: nextState.combo ?? gameState.combo,
      };
      if (prevPhase !== gameState.phase) {
        if (gameState.phase === 'playing') {
          currentStep = 0;
        }
        reconcileMusicLoop();
      }
    },
    playEvent,
    destroy() {
      stopBeatLoop();
      if (ctx && typeof ctx.close === 'function') {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
