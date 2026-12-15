import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WRAPPED_CARD_THEMES,
  WrappedCardRendererService,
} from './wrapped-card-renderer.service';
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
      total_minutes: 18420,
      total_hours: 307,
      equivalent_days: 12.8,
      fun_comparison: 'voos',
      total_unique_artists_avg: 54,
      peak_month: { mes: '2026-08', label: 'Agosto', minutes: 3210 },
      monthly_series: [],
    },
    eras: [],
    artist_quiz: { options: [], correct_artist_name: null },
    top_artists: [
      { rank: 1, name: 'Artista A', image_url: null, total_minutes: 2840, dominance_pct: 32, months_in_top15: 7, signature_track_id: 't1' },
    ],
    top_tracks: [
      {
        rank: 1,
        spotify_id: 't1',
        uri: 'spotify:track:t1',
        name: 'Música #1',
        artist_name: 'Artista A',
        album_name: 'Álbum Z',
        album_cover_url: null,
        duration_ms: 214000,
        total_plays: 112,
        total_minutes: 399,
        months_present: 6,
      },
    ],
    special_awards: { faithful_track: null, flash_obsession: null },
    top_albums: [],
    archetype: {
      id: 'monogamous',
      title: 'Monogâmico Musical',
      subtitle: 'Sub',
      highlights: ['32% do seu Top 15'],
    },
    soundtrack_plan: {
      immersion_track_id: 't1',
      eras_track_id: 't1',
      top_artist_track_id: 't1',
      top_track_id: 't1',
      top_album_track_id: 't1',
      finale_track_id: 't1',
    },
  };
}

describe('WrappedCardRendererService', () => {
  let service: WrappedCardRendererService;
  let fakeCtx: Record<string, any>;

  beforeEach(() => {
    const gradMock = { addColorStop: vi.fn() };
    fakeCtx = {
      createLinearGradient: vi.fn(() => gradMock),
      createRadialGradient: vi.fn(() => gradMock),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
      beginPath: vi.fn(),
      arc: vi.fn(),
      arcTo: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      clearRect: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      drawImage: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    };

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx as any);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback) {
      cb(new Blob(['fake-png'], { type: 'image/png' }));
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');

    TestBed.configureTestingModule({ providers: [WrappedCardRendererService] });
    service = TestBed.inject(WrappedCardRendererService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('gera PNG 1080x1920 para todos os 4 temas selecionáveis', async () => {
    const data = criarWrappedMock();

    for (const tema of WRAPPED_CARD_THEMES) {
      const blob = await service.renderCardBlob(data, tema.id);
      expect(blob.type).toBe('image/png');
      expect(blob.size).toBeGreaterThan(0);

      const url = await service.renderCardDataUrl(data, tema.id);
      expect(url.startsWith('data:image/png')).toBe(true);
    }
  });

  it('usa Web Share API quando disponível e faz fallback para download quando indisponível', async () => {
    const data = criarWrappedMock();
    const blob = new Blob(['png'], { type: 'image/png' });

    const shareSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      canShare: () => true,
      share: shareSpy,
    });
    expect(await service.shareCard(blob, data)).toBe('shared');
    expect(shareSpy).toHaveBeenCalledTimes(1);

    // Fallback para download
    vi.stubGlobal('navigator', {});
    const downloadSpy = vi.spyOn(service, 'downloadCard').mockImplementation(() => {});
    expect(await service.shareCard(blob, data)).toBe('downloaded');
    expect(downloadSpy).toHaveBeenCalledWith(blob);
  });
});
