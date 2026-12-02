import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FESTIVE_SONGS,
  midiToHz,
  resolveInitialMusicPref,
  resolveInitialTrackId,
  getFestiveSong,
  getNextFestiveSongId,
  getBeatDurationSeconds,
} from './festive-music.js';

test('midiToHz converts standard concert pitch and octaves accurately', () => {
  assert.equal(midiToHz(69), 440);
  assert.equal(Math.round(midiToHz(60) * 100) / 100, 261.63);
  assert.equal(midiToHz(81), 880);
  assert.equal(midiToHz(NaN), 0);
});

test('music preferences and track cycling resolve safely and loop across all festive songs', () => {
  assert.equal(resolveInitialMusicPref(null), 'on');
  assert.equal(resolveInitialMusicPref('on'), 'on');
  assert.equal(resolveInitialMusicPref('off'), 'off');

  assert.equal(resolveInitialTrackId(null), FESTIVE_SONGS[0].id);
  assert.equal(resolveInitialTrackId('unknown-id'), FESTIVE_SONGS[0].id);
  assert.equal(resolveInitialTrackId('silent-night'), 'silent-night');

  let current = FESTIVE_SONGS[0].id;
  const visited = [];
  for (let i = 0; i < FESTIVE_SONGS.length; i++) {
    visited.push(current);
    current = getNextFestiveSongId(current);
  }
  assert.equal(visited.length, 3);
  assert.equal(current, FESTIVE_SONGS[0].id);
});

test('every festive song has valid tempo, bounds, melody, chords, bass, and sleigh-bell events', () => {
  assert.ok(FESTIVE_SONGS.length >= 3);
  for (const song of FESTIVE_SONGS) {
    const lookedUp = getFestiveSong(song.id);
    assert.equal(lookedUp.id, song.id);
    assert.ok(song.title.length > 0);
    assert.ok(song.bpm >= 60 && song.bpm <= 180);
    assert.ok(song.totalBeats > 0);
    assert.ok(getBeatDurationSeconds(song.bpm) > 0);
    assert.ok(song.melody.length >= 16);
    assert.ok(song.chords.length >= 4);
    assert.ok(song.bass.length >= 4);
    assert.ok(song.bells.length >= 4);

    for (const [beat, midi, dur] of song.melody) {
      assert.ok(beat >= 0 && beat < song.totalBeats, `${song.id} beat ${beat} out of range`);
      assert.ok(midi >= 36 && midi <= 96, `${song.id} midi ${midi} out of range`);
      assert.ok(dur > 0, `${song.id} duration must be positive`);
    }
  }
});
