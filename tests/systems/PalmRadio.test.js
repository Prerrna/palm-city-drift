import { describe, it, expect } from 'vitest';
import {
  RADIO_STATIONS,
  pickStationForContext,
  PalmRadioEngine
} from '../../src/game3d/PalmRadio.js';

describe('PalmRadio', () => {
  it('defines all 5 requested royalty-free instrumental genres', () => {
    const genres = RADIO_STATIONS.map((s) => s.genre);
    expect(genres).toContain('SYNTHWAVE');
    expect(genres).toContain('CHILL ELECTRONIC');
    expect(genres).toContain('DEEP HOUSE');
    expect(genres).toContain('CINEMATIC ELECTRONIC');
    expect(genres).toContain('ENERGETIC RACING');
    expect(RADIO_STATIONS.length).toBe(5);
  });

  it('auto-selects appropriate station for gameplay situations', () => {
    expect(pickStationForContext({ phase: 'menu' })).toBe(1); // Chill Electronic
    expect(pickStationForContext({ missionType: 'explorer' })).toBe(1);
    expect(pickStationForContext({ missionType: 'time_attack' })).toBe(3); // Cinematic
    expect(pickStationForContext({ timeKey: 'night' })).toBe(2); // Deep House
    expect(pickStationForContext({ missionType: 'drift' })).toBe(0); // Synthwave
    expect(pickStationForContext({ mode: 'race' })).toBe(4); // Energetic Racing
  });

  it('supports next/prev wrap, play/pause, mute, and volume clamping', () => {
    const radio = new PalmRadioEngine();
    radio.setStation(0);
    radio.prevStation();
    expect(radio.prefs.stationIdx).toBe(4);
    radio.nextStation();
    expect(radio.prefs.stationIdx).toBe(0);
    radio.setVolume(2.5);
    expect(radio.prefs.volume).toBe(1);
    radio.setVolume(-1);
    expect(radio.prefs.volume).toBe(0);
    radio.togglePause();
    expect(radio.prefs.paused).toBe(true);
    radio.toggleMute();
    expect(radio.prefs.muted).toBe(true);
  });

  it('disables autoMode when user picks a station manually', () => {
    const radio = new PalmRadioEngine();
    radio.setAutoMode(true);
    radio.setStation(3, false);
    expect(radio.prefs.autoMode).toBe(false);
    expect(radio.getStation().id).toBe('cinematic');
  });
});
