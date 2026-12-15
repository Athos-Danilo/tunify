import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WrappedPlaylistService } from './wrapped-playlist.service';
import { WrappedService } from './wrapped.service';
import { SpotifyService } from './spotify.service';
import { Wrapped2026Response } from '../models/wrapped.models';

function criarWrappedMock(): Wrapped2026Response {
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
      total_minutes: 5000,
      total_hours: 83,
      equivalent_days: 3.5,
      fun_comparison: 'voos',
      total_unique_artists_avg: 40,
      peak_month: null,
      monthly_series: [],
    },
    eras: [],
    artist_quiz: { options: [], correct_artist_name: null },
    top_artists: [],
    top_tracks: [],
    special_awards: { faithful_track: null, flash_obsession: null },
    top_albums: [],
    archetype: { id: 'curator', title: 'Curador', subtitle: 'Sub', highlights: [] },
    soundtrack_plan: {
      immersion_track_id: null,
      eras_track_id: null,
      top_artist_track_id: null,
      top_track_id: null,
      top_album_track_id: null,
      finale_track_id: null,
    },
  };
}

describe('WrappedPlaylistService', () => {
  let service: WrappedPlaylistService;
  let wrappedMock: any;
  let spotifyMock: any;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    localStorage.clear();
    localStorage.setItem('spotify_token', 'tok_spotify_valido');

    const tracks150 = Array.from({ length: 150 }, (_, idx) => ({
      rank: idx + 1,
      spotify_id: `id_${idx + 1}`,
      uri: `spotify:track:id_${idx + 1}`,
      name: `Música ${idx + 1}`,
      artist_name: 'Artista',
      album_cover_url: null,
      total_plays: 200 - idx,
    }));

    wrappedMock = {
      obterTop200Anual: vi.fn().mockReturnValue(
        of({
          year: 2026,
          total_tracks: 150,
          playlist_suggested_name: 'Tunify Wrapped 2026 — Top 200',
          playlist_suggested_description: 'Suas 200 músicas mais ouvidas de 2026 no Tunify.',
          tracks: tracks150,
        })
      ),
    };

    spotifyMock = {
      obterPerfilSpotify: vi.fn().mockReturnValue(of({ id: 'spotify_user_1' })),
      criarPlaylist: vi.fn().mockReturnValue(
        of({
          id: 'pl_2026',
          external_urls: { spotify: 'https://open.spotify.com/playlist/pl_2026' },
        })
      ),
      adicionarMusicasPlaylist: vi.fn().mockReturnValue(of({ snapshot_id: 'snap' })),
      uploadCapaPlaylist: vi.fn().mockReturnValue(of(null)),
    };

    const gradMock = { addColorStop: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      createLinearGradient: vi.fn(() => gradMock),
      createRadialGradient: vi.fn(() => gradMock),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      drawImage: vi.fn(),
      fillStyle: '',
      font: '',
    } as any);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    );

    TestBed.configureTestingModule({
      providers: [
        WrappedPlaylistService,
        { provide: WrappedService, useValue: wrappedMock },
        { provide: SpotifyService, useValue: spotifyMock },
      ],
    });
    service = TestBed.inject(WrappedPlaylistService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('cria playlist, envia lotes sequenciais de 100 em 100 preservando ordem e aplica capa JPEG', async () => {
    await service.criarPlaylistTop200(criarWrappedMock());

    expect(service.status()).toBe('success');
    expect(service.totalTracksAdded()).toBe(150);
    expect(service.playlistUrl()).toBe('https://open.spotify.com/playlist/pl_2026');

    expect(spotifyMock.criarPlaylist).toHaveBeenCalledWith(
      'spotify_user_1',
      'tok_spotify_valido',
      'Tunify Wrapped 2026 — Top 200',
      'Suas 200 músicas mais ouvidas de 2026 no Tunify.'
    );

    // 2 lotes: 100 faixas (#1-#100) depois 50 faixas (#101-#150)
    expect(spotifyMock.adicionarMusicasPlaylist).toHaveBeenCalledTimes(2);
    const batch1 = spotifyMock.adicionarMusicasPlaylist.mock.calls[0][2];
    const batch2 = spotifyMock.adicionarMusicasPlaylist.mock.calls[1][2];
    expect(batch1).toHaveLength(100);
    expect(batch1[0]).toBe('spotify:track:id_1');
    expect(batch1[99]).toBe('spotify:track:id_100');
    expect(batch2).toHaveLength(50);
    expect(batch2[0]).toBe('spotify:track:id_101');
    expect(batch2[49]).toBe('spotify:track:id_150');

    expect(spotifyMock.uploadCapaPlaylist).toHaveBeenCalledWith(
      'pl_2026',
      'tok_spotify_valido',
      '/9j/4AAQSkZJRg=='
    );
  });

  it('trata token ausente e erro 401 do Spotify sinalizando necessidade de reconexão', async () => {
    localStorage.clear();
    await service.criarPlaylistTop200(criarWrappedMock());
    expect(service.status()).toBe('error');
    expect(service.needsReconnect()).toBe(true);

    localStorage.setItem('spotify_token', 'tok_expirado');
    spotifyMock.obterPerfilSpotify.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401, statusText: 'Unauthorized' }))
    );

    await service.criarPlaylistTop200(criarWrappedMock());
    expect(service.status()).toBe('error');
    expect(service.needsReconnect()).toBe(true);
    expect(service.errorMessage()).toContain('expirou');
  });
});
