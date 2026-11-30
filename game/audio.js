// Circuit Breaker — Procedural Web Audio API synthesizer
// Synthesizes weight-scaled tactile feedback with ±8% pitch variation and zero external audio asset dependencies.

const STORAGE_MUTE_KEY = 'cb_audio_muted';

export function createGameAudio() {
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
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

  function tone({
    type = 'triangle',
    startFreq = 440,
    endFreq = 220,
    duration = 0.09,
    gain = 0.08,
    delay = 0,
  }) {
    const audio = ensureContext();
    if (!audio) return;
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
    amp.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  function playEvent(ev) {
    if (muted || !ev) return;
    switch (ev.type) {
      case 'shoot':
        if (ev.weaponId === 'rail') {
          tone({ type: 'sawtooth', startFreq: jitter(780), endFreq: 160, duration: 0.16, gain: 0.09 });
          tone({ type: 'sine', startFreq: jitter(1320), endFreq: 420, duration: 0.11, gain: 0.05 });
        } else if (ev.weaponId === 'scatter') {
          tone({ type: 'triangle', startFreq: jitter(340), endFreq: 110, duration: 0.12, gain: 0.085 });
          tone({ type: 'square', startFreq: jitter(220), endFreq: 95, duration: 0.08, gain: 0.04 });
        } else {
          tone({ type: 'triangle', startFreq: jitter(580), endFreq: 240, duration: 0.075, gain: 0.06 });
        }
        break;

      case 'hit':
        tone({ type: 'square', startFreq: jitter(260), endFreq: 130, duration: 0.055, gain: 0.045 });
        break;

      case 'shield_block':
        tone({ type: 'sine', startFreq: jitter(1140), endFreq: 860, duration: 0.09, gain: 0.07 });
        tone({ type: 'triangle', startFreq: jitter(1620), endFreq: 1200, duration: 0.07, gain: 0.04, delay: 0.015 });
        break;

      case 'kill':
        tone({ type: 'sawtooth', startFreq: jitter(240), endFreq: 68, duration: 0.16, gain: 0.09 });
        tone({ type: 'triangle', startFreq: jitter(520), endFreq: 740, duration: 0.09, gain: 0.045, delay: 0.03 });
        break;

      case 'dash':
        tone({ type: 'sine', startFreq: jitter(280), endFreq: 660, duration: 0.11, gain: 0.065 });
        break;

      case 'telegraph':
        tone({
          type: 'sine',
          startFreq: ev.enemyType === 'charger' ? 240 : 480,
          endFreq: ev.enemyType === 'charger' ? 420 : 880,
          duration: 0.18,
          gain: 0.04,
        });
        break;

      case 'enemy_fire':
        tone({ type: 'sawtooth', startFreq: jitter(420), endFreq: 180, duration: 0.09, gain: 0.045 });
        break;

      case 'charger_lunge':
        tone({ type: 'sawtooth', startFreq: jitter(190), endFreq: 90, duration: 0.16, gain: 0.065 });
        break;

      case 'pickup':
        if (ev.kind === 'repair') {
          tone({ type: 'sine', startFreq: 440, endFreq: 660, duration: 0.11, gain: 0.07 });
          tone({ type: 'sine', startFreq: 660, endFreq: 880, duration: 0.14, gain: 0.06, delay: 0.07 });
        } else {
          tone({ type: 'triangle', startFreq: jitter(620), endFreq: 930, duration: 0.1, gain: 0.065 });
        }
        break;

      case 'player_hurt':
        tone({ type: 'sawtooth', startFreq: 185, endFreq: 52, duration: 0.22, gain: 0.12 });
        tone({ type: 'square', startFreq: 110, endFreq: 44, duration: 0.18, gain: 0.07, delay: 0.02 });
        break;

      case 'wave_clear':
        tone({ type: 'triangle', startFreq: 392, endFreq: 392, duration: 0.11, gain: 0.07 });
        tone({ type: 'triangle', startFreq: 493.88, endFreq: 493.88, duration: 0.11, gain: 0.07, delay: 0.09 });
        tone({ type: 'triangle', startFreq: 587.33, endFreq: 587.33, duration: 0.18, gain: 0.08, delay: 0.18 });
        break;

      case 'victory':
        tone({ type: 'triangle', startFreq: 440, endFreq: 440, duration: 0.13, gain: 0.08 });
        tone({ type: 'triangle', startFreq: 554.37, endFreq: 554.37, duration: 0.13, gain: 0.08, delay: 0.11 });
        tone({ type: 'triangle', startFreq: 659.25, endFreq: 659.25, duration: 0.14, gain: 0.08, delay: 0.22 });
        tone({ type: 'sine', startFreq: 880, endFreq: 880, duration: 0.28, gain: 0.09, delay: 0.34 });
        break;

      case 'defeat_start':
      case 'gameover':
        if (ev.type === 'defeat_start') {
          tone({ type: 'sawtooth', startFreq: 210, endFreq: 55, duration: 0.36, gain: 0.11 });
          tone({ type: 'triangle', startFreq: 165, endFreq: 72, duration: 0.38, gain: 0.08, delay: 0.12 });
        }
        break;

      default:
        break;
    }
  }

  return {
    unlock() {
      ensureContext();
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
      return muted;
    },
    toggleMute() {
      return this.setMuted(!muted);
    },
    playEvent,
  };
}
