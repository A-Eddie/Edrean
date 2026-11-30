// Circuit Breaker — Procedural Trending Beats Pattern Catalog & Sequencer Math
// Pure zero-DOM module so tempo, track cycling, note conversion, and dynamic wave layers can be unit-tested.

export const BEAT_TRACK_ORDER = ['afro', 'phonk', 'synth', 'off'];
export const DEFAULT_BEAT_TRACK = 'afro';

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getStepDurationSeconds(bpm) {
  const safeBpm = Math.max(60, Math.min(200, Number(bpm) || 120));
  return 60 / safeBpm / 4; // 16th-note step duration
}

// 32-step (2-bar, 16th-note) patterns inspired by trending electronic & street-groove genres
export const BEAT_TRACKS = {
  afro: {
    id: 'afro',
    name: 'Amapiano Pulse',
    shortName: 'Amapiano',
    genre: 'Afro / Log Drum',
    bpm: 114,
    swing: 0.08,
    chordStyle: 'rhodes',
    // 4-on-the-floor deep kick with subtle Afro bounce
    kick: [
      1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0,
      1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0,
    ],
    // Syncopated rimshot clave
    rim: [
      0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0,
      0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0,
    ],
    // Signature crisp 16th shaker pocket
    shaker: [
      0.5, 0.25, 0.9, 0.35, 0.5, 0.25, 0.95, 0.35, 0.5, 0.25, 0.9, 0.35, 0.5, 0.3, 0.95, 0.45,
      0.5, 0.25, 0.9, 0.35, 0.5, 0.25, 0.95, 0.35, 0.5, 0.25, 0.9, 0.35, 0.55, 0.35, 1.0, 0.5,
    ],
    hat: [
      0, 0, 0.4, 0, 0, 0, 0.5, 0, 0, 0, 0.4, 0, 0, 0, 0.65, 0,
      0, 0, 0.4, 0, 0, 0, 0.5, 0, 0, 0, 0.45, 0, 0, 0.4, 0.7, 0.35,
    ],
    snare: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0,
    ],
    // Signature Amapiano log-drum bass bounces (MIDI note numbers, 0 = rest)
    logDrum: [
      0, 0, 0, 41, 0, 0, 41, 0, 0, 44, 0, 41, 0, 39, 0, 0,
      0, 0, 0, 37, 0, 0, 37, 41, 0, 44, 0, 48, 0, 46, 44, 41,
    ],
    // Warm minor 9th Rhodes chord stabs (Fm9 -> DbMaj7 -> Bbm9 -> C7)
    chords: {
      0: [53, 56, 60, 63, 67],
      10: [53, 56, 60, 63],
      16: [49, 53, 56, 60, 63],
      24: [46, 53, 56, 60],
      28: [48, 52, 55, 58],
    },
    lead: [
      0, 0, 0, 0, 68, 0, 0, 65, 0, 0, 63, 0, 65, 0, 0, 0,
      0, 0, 0, 0, 68, 0, 72, 0, 70, 0, 68, 0, 65, 0, 63, 0,
    ],
  },

  phonk: {
    id: 'phonk',
    name: 'Drift 808 Phonk',
    shortName: 'Phonk 808',
    genre: 'Phonk / Trap',
    bpm: 132,
    swing: 0.02,
    chordStyle: 'dark',
    // Punchy half-time phonk/trap kick pattern
    kick: [
      1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0,
      1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0,
    ],
    // Hard trap snare/clap on beat 3 (steps 8 and 24)
    snare: [
      0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0.35,
      0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.45, 0,
    ],
    // Rolling trap hi-hats
    hat: [
      0.8, 0.4, 0.7, 0.4, 0.9, 0.45, 0.7, 0.55, 0.8, 0.4, 0.7, 0.45, 0.95, 0.6, 0.85, 0.65,
      0.8, 0.4, 0.7, 0.4, 0.9, 0.5, 0.8, 0.6, 0.8, 0.45, 0.7, 0.5, 1.0, 0.7, 0.85, 0.75,
    ],
    rim: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    shaker: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    // Saturated 808 sub bassline (F#m Phonk dark progression)
    bass808: [
      30, 0, 0, 0, 0, 0, 30, 0, 0, 0, 33, 0, 0, 0, 35, 0,
      30, 0, 0, 30, 0, 0, 0, 0, 0, 0, 37, 0, 0, 35, 0, 33,
    ],
    // Iconic metallic 808 cowbell drift hook
    cowbell: [
      66, 0, 66, 0, 69, 0, 73, 0, 69, 0, 66, 0, 64, 0, 66, 0,
      66, 0, 69, 0, 73, 0, 76, 0, 73, 0, 71, 0, 69, 66, 64, 0,
    ],
    chords: {
      0: [42, 49, 54],
      16: [40, 47, 52],
    },
    lead: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },

  synth: {
    id: 'synth',
    name: 'Cyber Overdrive',
    shortName: 'Cyber Synth',
    genre: 'Synthwave / Bass',
    bpm: 124,
    swing: 0.0,
    chordStyle: 'supersaw',
    kick: [
      1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0,
      1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0,
    ],
    snare: [
      0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0,
      0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.5,
    ],
    hat: [
      0.35, 0.35, 0.9, 0.35, 0.35, 0.35, 0.9, 0.35, 0.35, 0.35, 0.9, 0.35, 0.35, 0.35, 0.95, 0.5,
      0.35, 0.35, 0.9, 0.35, 0.35, 0.35, 0.9, 0.35, 0.35, 0.35, 0.9, 0.35, 0.35, 0.5, 0.95, 0.65,
    ],
    rim: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    shaker: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    // Driving 16th-note cyberpunk bassline (Am -> F -> C -> G)
    bassSynth: [
      33, 33, 45, 33, 33, 33, 45, 33, 29, 29, 41, 29, 29, 29, 41, 29,
      36, 36, 48, 36, 36, 36, 48, 36, 31, 31, 43, 31, 31, 38, 43, 40,
    ],
    chords: {
      0: [57, 60, 64, 67],
      8: [53, 57, 60, 64],
      16: [60, 64, 67, 71],
      24: [55, 59, 62, 67],
    },
    lead: [
      72, 0, 76, 0, 79, 0, 76, 0, 72, 0, 69, 0, 72, 0, 0, 0,
      76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 74, 0, 71, 0, 72, 0,
    ],
  },

  off: {
    id: 'off',
    name: 'SFX Only',
    shortName: 'Beats Off',
    genre: 'No Music',
    bpm: 120,
    swing: 0,
    chordStyle: 'none',
    kick: [],
    snare: [],
    hat: [],
    rim: [],
    shaker: [],
    chords: {},
    lead: [],
  },
};

export function getBeatTrack(id) {
  return BEAT_TRACKS[id] || BEAT_TRACKS[DEFAULT_BEAT_TRACK];
}

export function getNextBeatTrackId(currentId) {
  const idx = BEAT_TRACK_ORDER.indexOf(currentId);
  const nextIdx = idx < 0 ? 0 : (idx + 1) % BEAT_TRACK_ORDER.length;
  return BEAT_TRACK_ORDER[nextIdx];
}

// Compute dynamic music mix layers from gameplay state
export function getBeatLayerState(phase, wave = 1, combo = 1) {
  if (phase === 'paused' || phase === 'gameover' || phase === 'defeat_beat') {
    return {
      active: false,
      gain: 0,
      filterHz: 600,
      dropDrums: false,
      extraHats: false,
      leadBoost: false,
    };
  }
  if (phase === 'title') {
    return {
      active: true,
      gain: 0.45,
      filterHz: 1100,
      dropDrums: false,
      extraHats: false,
      leadBoost: false,
    };
  }
  const clampedWave = Math.max(1, Number(wave) || 1);
  const clampedCombo = Math.max(1, Number(combo) || 1);
  const energy = Math.min(1, 0.65 + (clampedWave - 1) * 0.07 + (clampedCombo - 1) * 0.05);
  return {
    active: true,
    gain: 0.8 + energy * 0.2,
    filterHz: 2600 + energy * 6800,
    dropDrums: true,
    extraHats: clampedWave >= 2 || clampedCombo >= 3,
    leadBoost: clampedCombo >= 2 || clampedWave >= 3,
  };
}
