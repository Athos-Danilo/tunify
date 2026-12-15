import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WrappedAudioService } from './wrapped-audio.service';
import { PlayerService } from './player.service';
import { WrappedService } from './wrapped.service';
import { Wrapped2026Response } from '../models/wrapped.models';

function mockWrappedData(): Wrapped2026Response {
  return {
    year: 2026,
    eligible: true,
    user: { display_name: 'Athos', foto_perfil: null },
    journey: {
      first_month: '2026-05',
      last_month: '2026-12',
      active_months_count: 8,
      period_badge: 'MAI → DEZ',
      intro_headline: 'Capítulos',
      is_newcomer: false,
    },
    immersion: {
      total_minutes: 1000,
      total_hours: 17,
      equivalent_days: 0.7,
      fun_comparison: 'teste',
      total_unique_artists_avg: 30,
      peak_month: { mes: '2026-08', label: 'Agosto', minutes: 300 },
      monthly_series: [],
    },
    eras: [
      {
        mes: '2026-08',
        label: 'Agosto',
        top_artist: { name: 'Artista Era', image_url: null, minutes: 300 },
        top_track: { spotify_id: 't_era', name: 'Som da Era', artist_name: 'Artista Era', album_cover_url: null, plays: 20 },
      },
    ],
    artist_quiz: { options: [], correct_artist_name: null },
    top_artists: [],
    top_tracks: [
      {
        rank: 1,
        spotify_id: 't1',
        uri: 'spotify:track:t1',
        name: 'Música #1',
        artist_name: 'Artista 1',
        album_name: 'Álbum 1',
        album_cover_url: null,
        duration_ms: 200_000,
        total_plays: 80,
        total_minutes: 266,
        months_present: 6,
      },
      {
        rank: 2,
        spotify_id: 't2',
        uri: 'spotify:track:t2',
        name: 'Música #2',
        artist_name: 'Artista 2',
        album_name: 'Álbum 2',
        album_cover_url: null,
        duration_ms: 180_000,
        total_plays: 50,
        total_minutes: 150,
        months_present: 4,
      },
      {
        rank: 3,
        spotify_id: 't3',
        uri: 'spotify:track:t3',
        name: 'Música #3',
        artist_name: 'Artista 3',
        album_name: 'Álbum 3',
        album_cover_url: null,
        duration_ms: 210_000,
        total_plays: 30,
        total_minutes: 105,
        months_present: 3,
      },
    ],
    special_awards: { faithful_track: null, flash_obsession: null },
    top_albums: [],
    archetype: { id: 'curator', title: 'Curador', subtitle: 'Sub', highlights: [] },
    soundtrack_plan: {
      immersion_track_id: 't3',
      eras_track_id: 't_era',
      top_artist_track_id: 't2',
      top_track_id: 't1',
      top_album_track_id: 't2',
      finale_track_id: 't2',
    },
  };
}

class MockAudioElement {
  src = '';
  preload = '';
  crossOrigin: string | null = null;
  loop = false;
  muted = false;
  volume = 1;
  paused = true;
  play = vi.fn().mockImplementation(async () => {
    this.paused = false;
  });
  pause = vi.fn().mockImplementation(() => {
    this.paused = true;
  });
  load = vi.fn();
  removeAttribute = vi.fn((attr: string) => {
    if (attr === 'src') this.src = '';
  });
}

describe('WrappedAudioService', () => {
  let fakeAudio: MockAudioElement;
  let playerMock: any;
  let wrappedMock: any;

  beforeEach(() => {
    fakeAudio = new MockAudioElement();
    vi.stubGlobal('Audio', vi.fn().mockImplementation(function () {
      return fakeAudio;
    }));

    playerMock = {
      isReady: vi.fn().mockReturnValue(true),
      activateElement: vi.fn().mockResolvedValue(undefined),
      tocarFaixaUnica: vi.fn().mockResolvedValue(true),
      pausePlayback: vi.fn().mockResolvedValue(undefined),
      resumePlayback: vi.fn().mockResolvedValue(undefined),
      getSavedVolume: vi.fn().mockReturnValue(0.9),
      setVolumeTransient: vi.fn(),
      iniciarPlayer: vi.fn(),
    };

    wrappedMock = {
      obterPreviewAudio: vi.fn().mockImplementation((artist: string, track: string) =>
        of({
          artist,
          track,
          preview_url: `https://cdn.deezer.com/${encodeURIComponent(track)}.mp3`,
          source: 'deezer',
          cached: false,
        })
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        WrappedAudioService,
        { provide: PlayerService, useValue: playerMock },
        { provide: WrappedService, useValue: wrappedMock },
      ],
    });
  });

  afterEach(() => {
    TestBed.inject(WrappedAudioService).stopAndCleanup();
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('desbloqueia áudio no SDK e HTML5 ao chamar unlockAudio e toca no refrão (~35%) via SDK', async () => {
    const audio = TestBed.inject(WrappedAudioService);
    const data = mockWrappedData();

    audio.unlockAudio();
    expect(audio.unlocked()).toBe(true);
    expect(playerMock.activateElement).toHaveBeenCalledTimes(1);

    await audio.playTrack({
      spotifyId: 't1',
      name: 'Música #1',
      artistName: 'Artista 1',
      durationMs: 200_000,
    });

    expect(playerMock.tocarFaixaUnica).toHaveBeenCalledWith('spotify:track:t1', 70_000);
    expect(audio.currentTrack()?.source).toBe('sdk');
    expect(audio.isPlaying()).toBe(true);

    // Hold-to-pause e resume
    audio.pauseForHold();
    expect(playerMock.pausePlayback).toHaveBeenCalled();
    expect(audio.isPlaying()).toBe(false);

    audio.resumeFromHold();
    expect(playerMock.resumePlayback).toHaveBeenCalled();
    expect(audio.isPlaying()).toBe(true);

    // Mudo instantâneo
    audio.toggleMute();
    expect(audio.isMuted()).toBe(true);
    expect(playerMock.setVolumeTransient).toHaveBeenCalledWith(0);

    // Limpeza ao sair
    audio.stopAndCleanup();
    expect(audio.currentTrack()).toBeNull();
    expect(audio.unlocked()).toBe(false);
  });

  it('usa fallback MP3 de 30s quando SDK não está disponível e pré-carrega o próximo slide', async () => {
    playerMock.isReady.mockReturnValue(false);
    const audio = TestBed.inject(WrappedAudioService);
    const data = mockWrappedData();

    audio.unlockAudio();
    audio.syncToSlide(1, data);

    // Aguarda microtasks do fallback assíncrono
    await vi.waitFor(() => {
      expect(audio.currentTrack()?.spotifyId).toBe('t3');
    });

    expect(audio.currentTrack()?.source).toBe('preview');
    expect(audio.isPlaying()).toBe(true);
    expect(fakeAudio.loop).toBe(true);
    expect(fakeAudio.src).toContain('M%C3%BAsica%20%233');

    // Pré-carregou a faixa do slide 2 (t_era)
    expect(wrappedMock.obterPreviewAudio).toHaveBeenCalledWith('Artista Era', 'Som da Era');

    // Slide 2 -> Slide 3 mantém a mesma faixa sem reiniciar
    audio.syncToSlide(2, data);
    await vi.waitFor(() => {
      expect(audio.currentTrack()?.spotifyId).toBe('t_era');
    });
    const callsBeforeQuiz = fakeAudio.play.mock.calls.length;
    audio.syncToSlide(3, data);
    expect(fakeAudio.play.mock.calls.length).toBe(callsBeforeQuiz);

    // Mute no HTML5 Audio
    audio.toggleMute();
    expect(fakeAudio.muted).toBe(true);
  });

  it('faz fallback para MP3 se o SDK retornar erro na chamada play (ex: conta Free)', async () => {
    playerMock.isReady.mockReturnValue(true);
    playerMock.tocarFaixaUnica.mockResolvedValue(false);

    const audio = TestBed.inject(WrappedAudioService);
    audio.unlockAudio();

    await audio.playTrack({
      spotifyId: 't1',
      name: 'Música #1',
      artistName: 'Artista 1',
      durationMs: 200_000,
    });

    expect(audio.currentTrack()?.source).toBe('preview');
    expect(audio.isPlaying()).toBe(true);
  });
});
