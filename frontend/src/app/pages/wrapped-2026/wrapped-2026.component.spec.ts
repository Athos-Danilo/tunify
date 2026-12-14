import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Wrapped2026Component } from './wrapped-2026.component';
import { WrappedService } from '../../core/services/wrapped.service';
import { WrappedAudioService, WrappedAudioTrackInfo } from '../../core/services/wrapped-audio.service';
import { Wrapped2026Response } from '../../core/models/wrapped.models';

function criarMockWrapped(eligible = true): Wrapped2026Response {
  return {
    year: 2026,
    eligible,
    user: { display_name: 'Athos', foto_perfil: null },
    journey: {
      first_month: '2026-05',
      last_month: '2026-12',
      active_months_count: 8,
      period_badge: 'MAI → DEZ',
      intro_headline: 'Sua história no Tunify começou em Maio.',
      is_newcomer: false,
    },
    immersion: {
      total_minutes: 18420,
      total_hours: 307,
      equivalent_days: 12.8,
      fun_comparison: 'equivalente a 12 voos diretos de São Paulo a Tóquio',
      total_unique_artists_avg: 54,
      peak_month: { mes: '2026-08', label: 'Agosto', minutes: 3210 },
      monthly_series: [{ mes: '2026-05', label: 'Mai', minutes: 1950, unique_artists: 42 }],
    },
    eras: [
      {
        mes: '2026-05',
        label: 'Maio',
        top_artist: { name: 'Artista A', image_url: null, minutes: 420 },
        top_track: { spotify_id: 't1', name: 'Faixa 1', artist_name: 'Artista A', album_cover_url: null, plays: 38 },
      },
    ],
    artist_quiz: {
      options: [{ name: 'Artista A', image_url: null }, { name: 'Artista B', image_url: null }],
      correct_artist_name: 'Artista A',
    },
    top_artists: [
      { rank: 1, name: 'Artista A', image_url: null, total_minutes: 2840, dominance_pct: 32, months_in_top15: 7, signature_track_id: 't1' },
    ],
    top_tracks: [
      {
        rank: 1,
        spotify_id: 't1',
        uri: 'spotify:track:t1',
        name: 'Faixa 1',
        artist_name: 'Artista A',
        album_name: 'Álbum Z',
        album_cover_url: null,
        duration_ms: 214000,
        total_plays: 112,
        total_minutes: 399,
        months_present: 6,
      },
    ],
    special_awards: {
      faithful_track: { spotify_id: 't2', name: 'Fiel', artist_name: 'Artista B', album_cover_url: null, months_present: 8, total_plays: 74 },
      flash_obsession: { spotify_id: 't3', name: 'Surto', artist_name: 'Artista C', album_cover_url: null, peak_month_label: 'Setembro', peak_month_plays: 51, total_plays: 54 },
    },
    top_albums: [
      { rank: 1, album_name: 'Álbum Z', artist_name: 'Artista A', album_cover_url: null, total_plays: 230, unique_tracks_played: 11, signature_track_id: 't1' },
    ],
    archetype: {
      id: 'monogamous',
      title: 'Monogâmico Musical',
      subtitle: 'Quando Artista A toca, o resto espera.',
      highlights: ['32% do seu Top 15', '2840 min', '7 meses no Top 15'],
    },
    soundtrack_plan: {
      immersion_track_id: 't3',
      eras_track_id: 't2',
      top_artist_track_id: 't1',
      top_track_id: 't1',
      top_album_track_id: 't1',
      finale_track_id: 't2',
    },
  };
}

describe('Wrapped2026Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  function setup(obs = of(criarMockWrapped(true))) {
    const service = { obterWrapped2026: vi.fn().mockReturnValue(obs) };
    const audioCurrentTrack = signal<WrappedAudioTrackInfo | null>(null);
    const audioIsPlaying = signal(false);
    const audioIsMuted = signal(false);
    const audioUnlocked = signal(false);
    const audioMock = {
      currentTrack: audioCurrentTrack,
      isPlaying: audioIsPlaying,
      isMuted: audioIsMuted,
      unlocked: audioUnlocked,
      initSdkIfAvailable: vi.fn(),
      unlockAudio: vi.fn(() => {
        audioUnlocked.set(true);
      }),
      syncToSlide: vi.fn((idx: number) => {
        if (idx > 0) {
          audioCurrentTrack.set({
            spotifyId: 't1',
            name: 'Faixa 1',
            artistName: 'Artista A',
            durationMs: 214000,
            source: 'preview',
          });
          audioIsPlaying.set(true);
        }
      }),
      toggleMute: vi.fn(() => audioIsMuted.update((v) => !v)),
      pauseForHold: vi.fn(),
      resumeFromHold: vi.fn(),
      stopAndCleanup: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [Wrapped2026Component],
      providers: [
        provideRouter([]),
        { provide: WrappedService, useValue: service },
        { provide: WrappedAudioService, useValue: audioMock },
      ],
    });
    const fixture = TestBed.createComponent(Wrapped2026Component);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, router, audioMock };
  }

  it('renderiza os 11 segmentos de progresso, ativa áudio ao começar e navega pelos 11 slides', () => {
    const { fixture, component, audioMock } = setup();

    const segments = fixture.nativeElement.querySelectorAll('.progress-segment');
    expect(segments.length).toBe(11);
    expect(component.currentSlideIndex()).toBe(0);

    component.iniciarExperiencia();
    fixture.detectChanges();
    expect(audioMock.unlockAudio).toHaveBeenCalledTimes(1);
    expect(audioMock.syncToSlide).toHaveBeenCalled();
    expect(component.currentSlideIndex()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Tocando agora: Faixa 1 — Artista A');

    for (let i = 2; i <= 10; i++) {
      component.nextSlide();
      expect(component.currentSlideIndex()).toBe(i);
    }

    component.nextSlide(); // não passa do último
    expect(component.currentSlideIndex()).toBe(10);

    component.previousSlide();
    expect(component.currentSlideIndex()).toBe(9);

    component.restartWrapped();
    expect(component.currentSlideIndex()).toBe(0);

    fixture.destroy();
    expect(audioMock.stopAndCleanup).toHaveBeenCalled();
  });

  it('navega por toque no terço esquerdo / dois terços direitos e pausa ao segurar (>180ms)', () => {
    const { fixture, component } = setup();
    component.goToSlide(2);
    fixture.detectChanges();

    const stage = fixture.nativeElement.querySelector('.story-stage') as HTMLElement;
    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 300,
      height: 600,
      right: 300,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // Toque rápido nos 2/3 direitos (x = 200) -> próximo slide (3)
    stage.dispatchEvent(new PointerEvent('pointerdown', { clientX: 200, clientY: 300, button: 0, pointerType: 'touch' }));
    vi.advanceTimersByTime(60);
    stage.dispatchEvent(new PointerEvent('pointerup', { clientX: 200, clientY: 300, button: 0, pointerType: 'touch' }));
    expect(component.currentSlideIndex()).toBe(3);

    // Toque rápido no terço esquerdo (x = 40) -> slide anterior (2)
    stage.dispatchEvent(new PointerEvent('pointerdown', { clientX: 40, clientY: 300, button: 0, pointerType: 'touch' }));
    vi.advanceTimersByTime(50);
    stage.dispatchEvent(new PointerEvent('pointerup', { clientX: 40, clientY: 300, button: 0, pointerType: 'touch' }));
    expect(component.currentSlideIndex()).toBe(2);

    // Hold-to-pause (> 180ms) pausa UI e não troca de slide ao soltar
    stage.dispatchEvent(new PointerEvent('pointerdown', { clientX: 220, clientY: 300, button: 0, pointerType: 'touch' }));
    vi.advanceTimersByTime(220);
    fixture.detectChanges();
    expect(component.isHolding()).toBe(true);
    expect(component.isEffectivelyPaused()).toBe(true);
    expect(fixture.nativeElement.querySelector('.story-chrome-top.ui-dimmed')).toBeTruthy();

    stage.dispatchEvent(new PointerEvent('pointerup', { clientX: 220, clientY: 300, button: 0, pointerType: 'touch' }));
    fixture.detectChanges();
    expect(component.isHolding()).toBe(false);
    expect(component.currentSlideIndex()).toBe(2);
  });

  it('responde aos atalhos de teclado ArrowRight, ArrowLeft, Space, KeyM e Escape', () => {
    const { component, router } = setup();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' }));
    expect(component.currentSlideIndex()).toBe(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' }));
    expect(component.currentSlideIndex()).toBe(0);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(component.isManuallyPaused()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }));
    expect(component.isMuted()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('exibe fallback amigável quando não elegível ou erro de carregamento', () => {
    const { fixture } = setup(of(criarMockWrapped(false)));
    expect(fixture.nativeElement.textContent).toContain('Seu primeiro capítulo está começando');

    TestBed.resetTestingModule();
    const { fixture: errFixture } = setup(throwError(() => new Error('500')));
    expect(errFixture.nativeElement.textContent).toContain('Algo saiu do ritmo');
  });
});
