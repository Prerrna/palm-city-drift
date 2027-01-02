import { describe, it, expect } from 'vitest';
import {
  RADIO_STATIONS,
  formatTrackTime,
  PalmRadioEngine
} from '../../src/game3d/PalmRadio.js';

describe('PalmRadio (Indian Infotainment — 3 Stations Only)', () => {
  it('strictly includes ONLY Punjabi Beats, Bollywood Hits, and Haryanvi Swag', () => {
    expect(RADIO_STATIONS.map((s) => s.name)).toEqual([
      'Punjabi Beats',
      'Bollywood Hits',
      'Haryanvi Swag'
    ]);
    expect(RADIO_STATIONS.map((s) => s.genre)).toEqual([
      'PUNJABI',
      'BOLLYWOOD',
      'HARYANVI'
    ]);
    expect(RADIO_STATIONS.length).toBe(3);
    for (const st of RADIO_STATIONS) {
      expect(st.tracks.length).toBe(4);
      expect(st.artSvg).toContain('<svg');
    }
  });

  it('supports station switching, track prev/next, shuffle, repeat, and favourites', () => {
    const radio = new PalmRadioEngine();
    radio.setStation(0, 0);
    expect(radio.getStation().id).toBe('punjabi');
    radio.nextTrack();
    expect(radio.prefs.trackIdx).toBe(1);
    radio.prevTrack();
    expect(radio.prefs.trackIdx).toBe(0);
    radio.nextStation();
    expect(radio.getStation().id).toBe('bollywood');
    radio.nextStation();
    expect(radio.getStation().id).toBe('haryanvi');
    radio.nextStation();
    expect(radio.getStation().id).toBe('punjabi');

    radio.toggleShuffle();
    expect(radio.prefs.shuffle).toBe(true);
    radio.toggleRepeat();
    expect(radio.prefs.repeat).toBe(true);

    const tid = radio.getTrack().id;
    radio.toggleFavorite(tid);
    expect(radio.isFavorite(tid)).toBe(true);
    radio.toggleFavorite(tid);
    expect(radio.isFavorite(tid)).toBe(false);
  });

  it('tracks recently played songs and keeps playback uninterrupted across car/mission switches', () => {
    const radio = new PalmRadioEngine();
    radio.setStation(1, 2);
    radio.elapsedSec = 42;
    radio.applyContext({ phase: 'playing', carId: 'cyber-wedge', missionType: 'race' });
    expect(radio.prefs.stationIdx).toBe(1);
    expect(radio.prefs.trackIdx).toBe(2);
    expect(radio.elapsedSec).toBe(42);
    expect(radio.prefs.recent.length).toBeGreaterThan(0);
    expect(radio.prefs.recent[0].stationName).toBe('Bollywood Hits');
  });

  it('handles volume clamping, ON/OFF, dialogue ducking, seeking, and time formatting', () => {
    const radio = new PalmRadioEngine();
    radio.setVolume(2.0);
    expect(radio.prefs.volume).toBe(1);
    radio.setVolume(-0.5);
    expect(radio.prefs.volume).toBe(0);
    radio.setEnabled(false);
    expect(radio.prefs.muted).toBe(true);
    radio.setEnabled(true);
    expect(radio.prefs.muted).toBe(false);
    radio.setDialogueDucking(true);
    expect(radio.dialogueDuckFactor).toBeCloseTo(0.28);
    radio.setDialogueDucking(false);
    expect(radio.dialogueDuckFactor).toBe(1.0);
    radio.seek(0.5);
    expect(radio.getProgress().pct).toBeCloseTo(50, 0);
    expect(formatTrackTime(125)).toBe('2:05');
  });
});
