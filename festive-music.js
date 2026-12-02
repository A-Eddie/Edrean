// Festive Season Polyphonic Web Audio Soundtrack Engine
// 100% offline-capable procedural holiday music box, warm electric piano, bass & sleigh bells.
// Pure song data, pitch conversion, and preference helpers are exported for deterministic Node tests.

export const FESTIVE_MUSIC_STORAGE_KEY = 'festiveMusic';
export const FESTIVE_TRACK_STORAGE_KEY = 'festiveMusicTrack';

export function midiToHz(midi) {
  if (!Number.isFinite(midi)) return 0;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function resolveInitialMusicPref(savedValue = null) {
  if (savedValue === 'off') return 'off';
  return 'on';
}

export function resolveInitialTrackId(savedTrackId = null) {
  if (savedTrackId && FESTIVE_SONGS.some((s) => s.id === savedTrackId)) {
    return savedTrackId;
  }
  return FESTIVE_SONGS[0].id;
}

export function getFestiveSong(trackId) {
  return FESTIVE_SONGS.find((s) => s.id === trackId) || FESTIVE_SONGS[0];
}

export function getNextFestiveSongId(currentId) {
  const idx = FESTIVE_SONGS.findIndex((s) => s.id === currentId);
  if (idx === -1) return FESTIVE_SONGS[0].id;
  return FESTIVE_SONGS[(idx + 1) % FESTIVE_SONGS.length].id;
}

// Note helper constants (MIDI numbers)
const R = 0; // rest
const C3 = 48, D3 = 50, E3 = 52, F3 = 53, G3 = 55, A3 = 57, B3 = 59;
const C4 = 60, Cs4 = 61, D4 = 62, Ds4 = 63, E4 = 64, F4 = 65, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71;
const C5 = 72, Cs5 = 73, D5 = 74, E5 = 76, F5 = 77, Fs5 = 78, G5 = 79, A5 = 81;

// Each song uses beat-based events:
// melody: [startBeat, midi, durationBeats, velocity]
// chords: [startBeat, [midi...], durationBeats]
// bass:   [startBeat, midi, durationBeats]
// bells:  array of beat positions for sleigh-bell jingles
export const FESTIVE_SONGS = [
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    subtitle: 'Celesta & Sleigh Bells',
    bpm: 132,
    totalBeats: 32,
    melody: [
      // Bar 1: B B B -
      [0, B4, 0.9, 0.95], [1, B4, 0.9, 0.9], [2, B4, 1.8, 1.0],
      // Bar 2: B B B -
      [4, B4, 0.9, 0.95], [5, B4, 0.9, 0.9], [6, B4, 1.8, 1.0],
      // Bar 3: B D5 G A
      [8, B4, 0.9, 0.95], [9, D5, 0.95, 1.0], [10, G4, 1.35, 0.92], [11.5, A4, 0.45, 0.85],
      // Bar 4: B - - -
      [12, B4, 3.4, 1.0],
      // Bar 5: C5 C5 C5 C5
      [16, C5, 0.9, 0.95], [17, C5, 0.9, 0.9], [18, C5, 1.35, 0.98], [19.5, C5, 0.45, 0.85],
      // Bar 6: C5 B B B B
      [20, C5, 0.9, 0.92], [21, B4, 0.9, 0.92], [22, B4, 0.9, 0.92], [23, B4, 0.45, 0.86], [23.5, B4, 0.45, 0.86],
      // Bar 7: D5 D5 C5 A4
      [24, D5, 0.9, 0.98], [25, D5, 0.9, 0.94], [26, C5, 0.9, 0.92], [27, A4, 0.9, 0.9],
      // Bar 8: G4 - - - (plus soft chime sparkle)
      [28, G4, 3.2, 1.0], [30, D5, 0.45, 0.48], [30.5, G5, 0.9, 0.44],
    ],
    chords: [
      [0, [G4, B4, D5], 3.8],
      [4, [G4, B4, D5], 3.8],
      [8, [G4, B4, D5], 3.8],
      [12, [G4, B4, D5], 3.8],
      [16, [G4, C5, E5], 3.8],
      [20, [G4, B4, D5], 3.8],
      [24, [Fs4, A4, D5], 3.8],
      [28, [G4, B4, D5], 3.8],
    ],
    bass: [
      [0, G3, 1.8], [2, D3, 1.8],
      [4, G3, 1.8], [6, D3, 1.8],
      [8, G3, 1.8], [10, D3, 1.8],
      [12, G3, 1.8], [14, B3, 1.8],
      [16, C3, 1.8], [18, G3, 1.8],
      [20, G3, 1.8], [22, B3, 1.8],
      [24, D3, 1.8], [26, A3, 1.8],
      [28, G3, 2.5], [30.5, D3, 1.2],
    ],
    bells: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
  },
  {
    id: 'merry-christmas',
    title: 'We Wish You a Merry Christmas',
    subtitle: 'Festive Music Box Waltz',
    bpm: 138,
    totalBeats: 24,
    melody: [
      // Pickup + Bar 1-2: D4 | G4 G4 A4 G4 Fs4 | E4 E4
      [0, D4, 0.9, 0.85],
      [1, G4, 0.95, 1.0], [2, G4, 0.45, 0.88], [2.5, A4, 0.45, 0.9], [3, G4, 0.45, 0.88], [3.5, Fs4, 0.45, 0.86],
      [4, E4, 0.95, 0.94], [5, E4, 0.95, 0.88], [6, E4, 0.95, 0.88],
      // Bar 3-4: A4 A4 B4 A4 G4 | Fs4 D4 D4
      [7, A4, 0.95, 1.0], [8, A4, 0.45, 0.9], [8.5, B4, 0.45, 0.92], [9, A4, 0.45, 0.88], [9.5, G4, 0.45, 0.86],
      [10, Fs4, 0.95, 0.94], [11, D4, 0.95, 0.88], [12, D4, 0.95, 0.88],
      // Bar 5-6: B4 B4 C5 B4 A4 | G4 E4 D4 D4
      [13, B4, 0.95, 1.0], [14, B4, 0.45, 0.9], [14.5, C5, 0.45, 0.95], [15, B4, 0.45, 0.9], [15.5, A4, 0.45, 0.88],
      [16, G4, 0.95, 0.96], [17, E4, 0.95, 0.9], [18, D4, 0.45, 0.84], [18.5, D4, 0.45, 0.84],
      // Bar 7-8: E4 A4 Fs4 | G4 - -
      [19, E4, 0.95, 0.92], [20, A4, 0.95, 0.96], [21, Fs4, 0.95, 0.94],
      [22, G4, 1.9, 1.0],
    ],
    chords: [
      [1, [G4, B4, D5], 2.8],
      [4, [E4, G4, C5], 2.8],
      [7, [E4, A4, Cs5], 2.8],
      [10, [D4, Fs4, A4], 2.8],
      [13, [Ds4, Fs4, B4], 2.8],
      [16, [E4, G4, B4], 2.8],
      [19, [E4, G4, C5], 1.4],
      [20.5, [D4, Fs4, A4], 1.4],
      [22, [G4, B4, D5], 2.0],
    ],
    bass: [
      [1, G3, 2.6],
      [4, C3, 2.6],
      [7, A3, 2.6],
      [10, D3, 2.6],
      [13, B3, 2.6],
      [16, E3, 2.6],
      [19, C3, 1.3], [20.5, D3, 1.3],
      [22, G3, 1.9],
    ],
    bells: [1, 4, 7, 10, 13, 16, 19, 22],
  },
  {
    id: 'silent-night',
    title: 'Silent Night',
    subtitle: 'Winter Chime Lullaby',
    bpm: 92,
    totalBeats: 36,
    melody: [
      // "Silent night" (G4. A4 G4 | E4.)
      [0, G4, 1.4, 0.88], [1.5, A4, 0.45, 0.82], [2, G4, 0.95, 0.85],
      [3, E4, 2.7, 0.9],
      // "Holy night" (G4. A4 G4 | E4.)
      [6, G4, 1.4, 0.88], [7.5, A4, 0.45, 0.82], [8, G4, 0.95, 0.85],
      [9, E4, 2.7, 0.9],
      // "All is calm" (D5 D5 B4 | C5 C5 G4)
      [12, D5, 1.85, 0.95], [14, D5, 0.95, 0.88], [15, B4, 2.7, 0.9],
      // "All is bright" (C5 C5 G4)
      [18, C5, 1.85, 0.95], [20, C5, 0.95, 0.88], [21, G4, 2.7, 0.9],
      // "Round yon virgin..." (A4 A4 C5. B4 A4 | G4. A4 G4 E4)
      [24, A4, 1.85, 0.92], [26, A4, 0.95, 0.88], [27, C5, 1.4, 0.96], [28.5, B4, 0.45, 0.86], [29, A4, 0.95, 0.88],
      // Resolution cadence: G4. A4 G4 | E4 - C4
      [30, G4, 1.4, 0.9], [31.5, A4, 0.45, 0.84], [32, G4, 0.95, 0.86],
      [33, C4, 2.8, 0.92],
    ],
    chords: [
      [0, [C4, E4, G4], 5.6],
      [6, [C4, E4, G4], 5.6],
      [12, [D4, G4, B4], 5.6],
      [18, [C4, E4, G4], 5.6],
      [24, [C4, F4, A4], 5.6],
      [30, [C4, E4, G4], 2.8],
      [33, [C4, E4, G4], 2.8],
    ],
    bass: [
      [0, C3, 2.8], [3, G3, 2.8],
      [6, C3, 2.8], [9, G3, 2.8],
      [12, G3, 2.8], [15, D3, 2.8],
      [18, C3, 2.8], [21, E3, 2.8],
      [24, F3, 2.8], [27, C3, 2.8],
      [30, G3, 2.6], [33, C3, 2.8],
    ],
    bells: [0, 6, 12, 18, 24, 30],
  },
];

// Suppress unused rest marker linter warnings while keeping notation clear
void R;

export function getBeatDurationSeconds(bpm) {
  return 60 / Math.max(40, bpm || 120);
}

export function createFestiveAudioPlayer(onStateChange = () => {}) {
  let ctx = null;
  let masterGain = null;
  let masterFilter = null;
  let compressor = null;
  let echoDelay = null;
  let echoFeedback = null;
  let echoFilter = null;
  let echoSend = null;
  let noiseBuffer = null;

  let enabledPref = 'on';
  let trackId = FESTIVE_SONGS[0].id;
  let playing = false;
  let duckedByGame = false;
  let unlocked = false;
  let destroyed = false;

  // Lookahead scheduler state
  let schedulerTimer = 0;
  let songStartTime = 0;
  let lastScheduledBeat = -0.001;
  let loopCount = 0;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      enabledPref = resolveInitialMusicPref(window.localStorage.getItem(FESTIVE_MUSIC_STORAGE_KEY));
      trackId = resolveInitialTrackId(window.localStorage.getItem(FESTIVE_TRACK_STORAGE_KEY));
    }
  } catch {
    enabledPref = 'on';
    trackId = FESTIVE_SONGS[0].id;
  }

  function emit() {
    if (destroyed) return;
    const song = getFestiveSong(trackId);
    onStateChange({
      playing,
      enabledPref,
      unlocked,
      duckedByGame,
      trackId: song.id,
      title: song.title,
      subtitle: song.subtitle,
    });
  }

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.2;
        compressor.connect(ctx.destination);

        masterFilter = ctx.createBiquadFilter();
        masterFilter.type = 'lowpass';
        masterFilter.frequency.value = 5400;
        masterFilter.Q.value = 0.5;

        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;
        masterFilter.connect(masterGain);
        masterGain.connect(compressor);

        // Warm cozy holiday room echo
        echoDelay = ctx.createDelay(0.6);
        echoDelay.delayTime.value = 0.26;
        echoFilter = ctx.createBiquadFilter();
        echoFilter.type = 'lowpass';
        echoFilter.frequency.value = 2400;
        echoFeedback = ctx.createGain();
        echoFeedback.gain.value = 0.24;
        echoSend = ctx.createGain();
        echoSend.gain.value = 0.26;

        masterFilter.connect(echoSend);
        echoSend.connect(echoDelay);
        echoDelay.connect(echoFilter);
        echoFilter.connect(echoFeedback);
        echoFeedback.connect(echoDelay);
        echoFilter.connect(masterGain);

        // Crisp noise buffer for sleigh bells
        const sampleRate = ctx.sampleRate || 44100;
        const length = Math.floor(sampleRate * 0.4);
        noiseBuffer = ctx.createBuffer(1, length, sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      } catch {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Celesta / Holiday Music-Box Bell Voice
  function playCelesta(time, midi, durSec, velocity = 0.9) {
    if (!ctx || !masterFilter || !midi) return;
    const freq = midiToHz(midi);
    const decay = Math.max(0.18, Math.min(2.2, durSec * 1.15));

    // Warm fundamental sine
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    g1.gain.setValueAtTime(0.0001, time);
    g1.gain.linearRampToValueAtTime(0.26 * velocity, time + 0.01);
    g1.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    osc1.connect(g1);
    g1.connect(masterFilter);
    osc1.start(time);
    osc1.stop(time + decay + 0.03);

    // Shimmering 2nd harmonic triangle
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.linearRampToValueAtTime(0.075 * velocity, time + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + decay * 0.52);
    osc2.connect(g2);
    g2.connect(masterFilter);
    osc2.start(time);
    osc2.stop(time + decay * 0.56 + 0.02);

    // Delicate bell-attack chime ping (4th harmonic)
    const osc3 = ctx.createOscillator();
    const g3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 4, time);
    g3.gain.setValueAtTime(0.0001, time);
    g3.gain.linearRampToValueAtTime(0.028 * velocity, time + 0.004);
    g3.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc3.connect(g3);
    g3.connect(masterFilter);
    osc3.start(time);
    osc3.stop(time + 0.16);
  }

  // Soft Rolled Harp / Warm Rhodes Chord
  function playWarmChord(time, midis, durSec) {
    if (!ctx || !masterFilter || !midis?.length) return;
    const decay = Math.max(0.45, Math.min(2.8, durSec * 1.05));
    for (let i = 0; i < midis.length; i++) {
      const noteTime = time + i * 0.022; // gentle harp roll
      const freq = midiToHz(midis[i]);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);
      amp.gain.setValueAtTime(0.0001, noteTime);
      amp.gain.linearRampToValueAtTime(0.055, noteTime + 0.028);
      amp.gain.exponentialRampToValueAtTime(0.0001, noteTime + decay);
      osc.connect(amp);
      amp.connect(masterFilter);
      osc.start(noteTime);
      osc.stop(noteTime + decay + 0.03);
    }
  }

  // Round Cozy Acoustic Bass
  function playWarmBass(time, midi, durSec) {
    if (!ctx || !masterFilter || !midi) return;
    const freq = midiToHz(midi);
    const decay = Math.max(0.3, Math.min(2.0, durSec * 0.95));
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.18, time + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    osc.connect(amp);
    amp.connect(masterFilter);
    osc.start(time);
    osc.stop(time + decay + 0.03);
  }

  // Crisp Sleigh-Bell Shake
  function playSleighBell(time, accent = false) {
    if (!ctx || !masterFilter || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = accent ? 6800 : 5900;
    bp.Q.value = 3.2;

    const amp = ctx.createGain();
    const gain = accent ? 0.052 : 0.034;
    const dur = accent ? 0.14 : 0.095;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(gain, time + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(bp);
    bp.connect(amp);
    amp.connect(masterFilter);
    src.start(time);
    src.stop(time + dur + 0.02);

    // Subtle metallic jingle ping
    const bellOsc = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(accent ? 4420 : 3960, time);
    bellGain.gain.setValueAtTime(0.0001, time);
    bellGain.gain.linearRampToValueAtTime(accent ? 0.016 : 0.01, time + 0.004);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    bellOsc.connect(bellGain);
    bellGain.connect(masterFilter);
    bellOsc.start(time);
    bellOsc.stop(time + 0.09);
  }

  function scheduleWindow() {
    if (!ctx || !playing || duckedByGame || destroyed) return;
    if (ctx.state === 'suspended') return;

    const song = getFestiveSong(trackId);
    const beatSec = getBeatDurationSeconds(song.bpm);
    const now = ctx.currentTime;
    const lookaheadSec = 0.18;

    const currentBeatAbs = (now - songStartTime) / beatSec;
    const windowEndAbs = (now + lookaheadSec - songStartTime) / beatSec;

    // Catch up cleanly if tab was suspended/backgrounded
    if (currentBeatAbs - lastScheduledBeat > 4) {
      songStartTime = now;
      lastScheduledBeat = -0.001;
      return;
    }

    const fromBeat = lastScheduledBeat;
    const toBeat = windowEndAbs;
    if (toBeat <= fromBeat) return;

    const startLoop = Math.max(0, Math.floor(Math.max(0, fromBeat) / song.totalBeats));
    const endLoop = Math.max(startLoop, Math.floor(Math.max(0, toBeat) / song.totalBeats));

    for (let loop = startLoop; loop <= endLoop; loop++) {
      const baseBeat = loop * song.totalBeats;

      for (let i = 0; i < song.melody.length; i++) {
        const [b, midi, dur, vel] = song.melody[i];
        const absB = baseBeat + b;
        if (absB > fromBeat && absB <= toBeat) {
          playCelesta(songStartTime + absB * beatSec, midi, dur * beatSec, vel);
        }
      }

      for (let i = 0; i < song.chords.length; i++) {
        const [b, midis, dur] = song.chords[i];
        const absB = baseBeat + b;
        if (absB > fromBeat && absB <= toBeat) {
          playWarmChord(songStartTime + absB * beatSec, midis, dur * beatSec);
        }
      }

      for (let i = 0; i < song.bass.length; i++) {
        const [b, midi, dur] = song.bass[i];
        const absB = baseBeat + b;
        if (absB > fromBeat && absB <= toBeat) {
          playWarmBass(songStartTime + absB * beatSec, midi, dur * beatSec);
        }
      }

      for (let i = 0; i < song.bells.length; i++) {
        const b = song.bells[i];
        const absB = baseBeat + b;
        if (absB > fromBeat && absB <= toBeat) {
          playSleighBell(songStartTime + absB * beatSec, i % 4 === 0);
        }
      }

      // Gently advance to the next holiday carol after 2 full verses so the playlist stays lively
      if (loop > loopCount) {
        loopCount = loop;
        if (loopCount >= 2) {
          loopCount = 0;
          trackId = getNextFestiveSongId(trackId);
          songStartTime = songStartTime + (loop + 1) * song.totalBeats * beatSec;
          lastScheduledBeat = -0.001;
          emit();
          return;
        }
      }
    }

    lastScheduledBeat = toBeat;
  }

  function startScheduler() {
    if (schedulerTimer || typeof window === 'undefined') return;
    schedulerTimer = window.setInterval(scheduleWindow, 40);
  }

  function stopScheduler() {
    if (schedulerTimer && typeof window !== 'undefined') {
      window.clearInterval(schedulerTimer);
      schedulerTimer = 0;
    }
  }

  function fadeGain(target, timeConstant = 0.08) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(Math.max(0.0001, target), now, timeConstant);
  }

  function persistPref() {
    try {
      window.localStorage.setItem(FESTIVE_MUSIC_STORAGE_KEY, enabledPref);
      window.localStorage.setItem(FESTIVE_TRACK_STORAGE_KEY, trackId);
    } catch {
      // ignore storage errors
    }
  }

  function startPlayback() {
    if (destroyed) return false;
    const audio = ensureContext();
    if (!audio) return false;
    unlocked = true;
    playing = true;
    if (duckedByGame) {
      fadeGain(0.0001, 0.05);
      emit();
      return true;
    }
    songStartTime = audio.currentTime + 0.06;
    lastScheduledBeat = -0.001;
    loopCount = 0;
    fadeGain(0.24, 0.14);
    startScheduler();
    scheduleWindow();
    emit();
    return true;
  }

  function pausePlayback(updatePref = false) {
    playing = false;
    stopScheduler();
    fadeGain(0.0001, 0.06);
    if (updatePref) {
      enabledPref = 'off';
      persistPref();
    }
    emit();
  }

  // Cheerful Santa Flyby Sound: galloping sleigh bells + jolly "Ho-Ho-Ho" vocal formant + golden chime sparkle
  function playSantaSound() {
    if (destroyed || duckedByGame || enabledPref === 'off') return false;
    const audio = ensureContext();
    if (!audio || !masterFilter || audio.state === 'suspended') return false;

    const base = audio.currentTime + 0.04;

    // 1. Cascading sleigh-bell gallop across the sky
    const bellOffsets = [0.0, 0.16, 0.32, 0.48, 0.66, 0.84, 1.04, 1.24, 1.46, 1.7, 1.96];
    for (let i = 0; i < bellOffsets.length; i++) {
      playSleighBell(base + bellOffsets[i], i % 2 === 0);
    }

    // 2. Warm jolly "Ho! Ho! Ho!" 3-syllable resonant formant voice
    const hoNotes = [
      { t: 0.22, f0: 158, fEnd: 134, dur: 0.28 },
      { t: 0.64, f0: 146, fEnd: 122, dur: 0.28 },
      { t: 1.06, f0: 132, fEnd: 106, dur: 0.42 },
    ];
    for (let i = 0; i < hoNotes.length; i++) {
      const n = hoNotes[i];
      const start = base + n.t;
      const src = audio.createOscillator();
      src.type = 'sawtooth';
      src.frequency.setValueAtTime(n.f0, start);
      src.frequency.exponentialRampToValueAtTime(n.fEnd, start + n.dur);

      // Two warm "oh" vowel formant filters (~480Hz + ~920Hz)
      const f1 = audio.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(480, start);
      f1.Q.value = 3.2;

      const f2 = audio.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(920, start);
      f2.Q.value = 4.0;

      const amp = audio.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(0.28, start + 0.045);
      amp.gain.setValueAtTime(0.24, start + n.dur * 0.55);
      amp.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);

      src.connect(f1);
      src.connect(f2);
      f1.connect(amp);
      f2.connect(amp);
      amp.connect(masterFilter);
      src.start(start);
      src.stop(start + n.dur + 0.04);
    }

    // 3. Sparkling stardust celesta arpeggio (G5 - B5 - D6 - G6)
    const sparkles = [79, 83, 86, 91];
    for (let i = 0; i < sparkles.length; i++) {
      playCelesta(base + 0.14 + i * 0.12, sparkles[i], 0.65, 0.55);
    }

    // Ensure masterGain is audible briefly even if background song is currently paused
    if (!playing && masterGain) {
      fadeGain(0.28, 0.05);
      window.setTimeout(() => {
        if (!playing && !destroyed) fadeGain(0.0001, 0.18);
      }, 2400);
    }
    return true;
  }

  return {
    getState() {
      const song = getFestiveSong(trackId);
      return {
        playing,
        enabledPref,
        unlocked,
        duckedByGame,
        trackId: song.id,
        title: song.title,
        subtitle: song.subtitle,
      };
    },
    play(persist = true) {
      if (persist) {
        enabledPref = 'on';
        persistPref();
      }
      return startPlayback();
    },
    pause(persist = true) {
      pausePlayback(persist);
    },
    toggle() {
      if (playing) {
        pausePlayback(true);
        return false;
      }
      enabledPref = 'on';
      persistPref();
      return startPlayback();
    },
    nextTrack() {
      trackId = getNextFestiveSongId(trackId);
      loopCount = 0;
      persistPref();
      if (playing && ctx) {
        songStartTime = ctx.currentTime + 0.06;
        lastScheduledBeat = -0.001;
        scheduleWindow();
      } else if (!playing) {
        enabledPref = 'on';
        persistPref();
        startPlayback();
        return getFestiveSong(trackId);
      }
      emit();
      return getFestiveSong(trackId);
    },
    playSantaSound,
    unlockFromGesture(isFestiveOn) {
      unlocked = true;
      if (isFestiveOn && enabledPref === 'on' && !playing && !duckedByGame) {
        startPlayback();
      }
    },
    setDuckedByGame(isGamePlayingAudio) {
      const next = Boolean(isGamePlayingAudio);
      if (duckedByGame === next) return;
      duckedByGame = next;
      if (duckedByGame) {
        stopScheduler();
        fadeGain(0.0001, 0.06);
      } else if (playing && ctx) {
        songStartTime = ctx.currentTime + 0.12;
        lastScheduledBeat = -0.001;
        fadeGain(0.24, 0.14);
        startScheduler();
        scheduleWindow();
      }
      emit();
    },
    setTabHidden(hidden) {
      if (hidden) {
        stopScheduler();
        fadeGain(0.0001, 0.04);
      } else if (playing && !duckedByGame && ctx) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        songStartTime = ctx.currentTime + 0.08;
        lastScheduledBeat = -0.001;
        fadeGain(0.24, 0.12);
        startScheduler();
        scheduleWindow();
      }
    },
    destroy() {
      destroyed = true;
      stopScheduler();
      if (ctx && typeof ctx.close === 'function') {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
