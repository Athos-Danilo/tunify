import {
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  ChevronLeft,
  ChevronRight,
  LucideAngularModule,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-angular';
import { WrappedService } from '../../core/services/wrapped.service';
import { WrappedAudioService } from '../../core/services/wrapped-audio.service';
import { Wrapped2026Response } from '../../core/models/wrapped.models';
import { WrappedBackgroundCanvasComponent } from './components/wrapped-background-canvas.component';
import { SlideIntroComponent } from './slides/slide-intro.component';
import { SlideImmersionComponent } from './slides/slide-immersion.component';
import { SlideErasComponent } from './slides/slide-eras.component';
import { SlideArtistQuizComponent } from './slides/slide-artist-quiz.component';
import { SlideTopArtistComponent } from './slides/slide-top-artist.component';
import { SlideTopArtistsListComponent } from './slides/slide-top-artists-list.component';
import { SlideTopTrackComponent } from './slides/slide-top-track.component';
import {
  SlidePreviewTrackEvent,
  SlideTopTracksAwardsComponent,
} from './slides/slide-top-tracks-awards.component';
import { SlideTopAlbumsComponent } from './slides/slide-top-albums.component';
import { SlideArchetypeComponent } from './slides/slide-archetype.component';
import { SlideFinaleComponent } from './slides/slide-finale.component';

export interface WrappedSlideMeta {
  index: number;
  id: string;
  kicker: string;
  title: string;
  durationMs: number;
  palette: [string, string, string];
  coverSelector: (data: Wrapped2026Response) => string | null;
}

export const WRAPPED_SLIDES: WrappedSlideMeta[] = [
  {
    index: 0,
    id: 'intro',
    kicker: 'RETROSPECTIVA ANUAL',
    title: 'Tunify Wrapped 2026',
    durationMs: 0,
    palette: ['#0285ff', '#1db954', '#7c3aed'],
    coverSelector: (d) => d.top_tracks[0]?.album_cover_url ?? d.user.foto_perfil ?? null,
  },
  {
    index: 1,
    id: 'immersion',
    kicker: 'CAPÍTULO 01 • IMERSÃO',
    title: 'Sua Imersão Sonora',
    durationMs: 7000,
    palette: ['#0285ff', '#00d4ff', '#1db954'],
    coverSelector: (d) => d.top_tracks[2]?.album_cover_url ?? d.top_tracks[0]?.album_cover_url ?? null,
  },
  {
    index: 2,
    id: 'eras',
    kicker: 'CAPÍTULO 02 • ERAS',
    title: 'Suas Eras de 2026',
    durationMs: 8000,
    palette: ['#7c3aed', '#0285ff', '#ec4899'],
    coverSelector: (d) => d.eras[0]?.top_track?.album_cover_url ?? d.eras[0]?.top_artist?.image_url ?? null,
  },
  {
    index: 3,
    id: 'quiz',
    kicker: 'CAPÍTULO 03 • DESAFIO',
    title: 'Quem foi seu Artista #1?',
    durationMs: 0,
    palette: ['#f59e0b', '#ec4899', '#6366f1'],
    coverSelector: () => null,
  },
  {
    index: 4,
    id: 'top-artist',
    kicker: 'CAPÍTULO 04 • LÍDER ABSOLUTO',
    title: 'Seu Artista #1',
    durationMs: 7000,
    palette: ['#1db954', '#0285ff', '#0f766e'],
    coverSelector: (d) => d.top_artists[0]?.image_url ?? null,
  },
  {
    index: 5,
    id: 'top-artists',
    kicker: 'CAPÍTULO 05 • PÓDIO',
    title: 'Top 5 Artistas',
    durationMs: 7500,
    palette: ['#0ea5e9', '#6366f1', '#1db954'],
    coverSelector: (d) => d.top_artists[1]?.image_url ?? d.top_artists[0]?.image_url ?? null,
  },
  {
    index: 6,
    id: 'top-track',
    kicker: 'CAPÍTULO 06 • OBSESSÃO DO ANO',
    title: 'Sua Música #1',
    durationMs: 7500,
    palette: ['#ec4899', '#8b5cf6', '#0285ff'],
    coverSelector: (d) => d.top_tracks[0]?.album_cover_url ?? null,
  },
  {
    index: 7,
    id: 'top-tracks-awards',
    kicker: 'CAPÍTULO 07 • RANKING & PRÊMIOS',
    title: 'Top 5 Músicas & Prêmios',
    durationMs: 8000,
    palette: ['#14b8a6', '#0285ff', '#f59e0b'],
    coverSelector: (d) => d.special_awards.faithful_track?.album_cover_url ?? d.top_tracks[1]?.album_cover_url ?? null,
  },
  {
    index: 8,
    id: 'top-albums',
    kicker: 'CAPÍTULO 08 • DISCOTECA',
    title: 'Top Álbuns de 2026',
    durationMs: 7500,
    palette: ['#f97316', '#db2777', '#4f46e5'],
    coverSelector: (d) => d.top_albums[0]?.album_cover_url ?? null,
  },
  {
    index: 9,
    id: 'archetype',
    kicker: 'CAPÍTULO 09 • IDENTIDADE',
    title: 'Seu Arquétipo Tunify',
    durationMs: 8000,
    palette: ['#8b5cf6', '#1db954', '#06b6d4'],
    coverSelector: (d) => d.top_tracks[1]?.album_cover_url ?? d.user.foto_perfil ?? null,
  },
  {
    index: 10,
    id: 'finale',
    kicker: 'CAPÍTULO 10 • GRAND FINALE',
    title: 'Card & Playlist Top 200',
    durationMs: 0,
    palette: ['#1db954', '#0285ff', '#a855f7'],
    coverSelector: (d) => d.top_tracks[0]?.album_cover_url ?? null,
  },
];

@Component({
  selector: 'app-wrapped-2026',
  standalone: true,
  imports: [
    CommonModule,
    LucideAngularModule,
    WrappedBackgroundCanvasComponent,
    SlideIntroComponent,
    SlideImmersionComponent,
    SlideErasComponent,
    SlideArtistQuizComponent,
    SlideTopArtistComponent,
    SlideTopArtistsListComponent,
    SlideTopTrackComponent,
    SlideTopTracksAwardsComponent,
    SlideTopAlbumsComponent,
    SlideArchetypeComponent,
    SlideFinaleComponent,
  ],
  templateUrl: './wrapped-2026.component.html',
  styleUrl: './wrapped-2026.component.scss',
})
export class Wrapped2026Component implements OnInit, OnDestroy {
  @ViewChild('stageEl') stageEl?: ElementRef<HTMLElement>;

  private wrappedService = inject(WrappedService);
  private audioService = inject(WrappedAudioService);
  private router = inject(Router);
  private zone = inject(NgZone);

  readonly slides = WRAPPED_SLIDES;
  readonly totalSlides = WRAPPED_SLIDES.length;

  readonly icons = {
    ChevronLeft,
    ChevronRight,
    Music,
    Pause,
    Play,
    Volume2,
    VolumeX,
    X,
  };

  loading = signal(true);
  errorMsg = signal<string | null>(null);
  wrappedData = signal<Wrapped2026Response | null>(null);

  currentSlideIndex = signal(0);
  activeProgress = signal(0);
  isManuallyPaused = signal(false);
  isHolding = signal(false);
  readonly isMuted = this.audioService.isMuted;
  readonly currentAudioTrack = this.audioService.currentTrack;
  readonly isAudioPlaying = this.audioService.isPlaying;

  readonly isEffectivelyPaused = computed(() => this.isManuallyPaused() || this.isHolding());

  readonly currentSlide = computed(() => this.slides[this.currentSlideIndex()] ?? this.slides[0]);

  readonly currentCoverUrl = computed(() => {
    const data = this.wrappedData();
    if (!data) return null;
    return this.currentSlide().coverSelector(data);
  });

  readonly currentAmbientBackground = computed(() => {
    const [c1, c2, c3] = this.currentSlide().palette;
    return `radial-gradient(circle at 20% 25%, ${c1}55, transparent 55%), radial-gradient(circle at 80% 75%, ${c2}44, transparent 55%), radial-gradient(circle at 50% 50%, ${c3}33, #050811 80%)`;
  });

  private rafId: number | null = null;
  private lastTickMs = 0;
  private elapsedInSlideMs = 0;

  private pointerActive = false;
  private pointerDownPos = { x: 0, y: 0 };
  private tapCancelled = false;
  private holdTimeoutId: number | null = null;

  constructor() {
    effect(() => {
      if (this.isEffectivelyPaused()) {
        this.audioService.pauseForHold();
      } else {
        this.audioService.resumeFromHold();
      }
    });
  }

  ngOnInit(): void {
    this.audioService.initSdkIfAvailable();
    this.carregarDados();
  }

  ngOnDestroy(): void {
    this.stopProgressLoop();
    this.clearHoldTimer();
    this.audioService.stopAndCleanup();
  }

  carregarDados(): void {
    this.loading.set(true);
    this.errorMsg.set(null);
    this.stopProgressLoop();

    this.wrappedService.obterWrapped2026().subscribe({
      next: (data) => {
        this.wrappedData.set(data);
        this.loading.set(false);
        if (data.eligible) {
          this.goToSlide(0, false);
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 403) {
          this.errorMsg.set('O Tunify Wrapped 2026 ainda está em acesso antecipado. Em breve será liberado para você!');
        } else {
          this.errorMsg.set('Não conseguimos carregar sua retrospectiva agora. Tente novamente em instantes.');
        }
      },
    });
  }

  iniciarExperiencia(): void {
    this.triggerHaptic();
    this.isManuallyPaused.set(false);
    this.audioService.unlockAudio();
    this.nextSlide();
  }

  goToSlide(index: number, withHaptic = false): void {
    const clamped = Math.max(0, Math.min(this.totalSlides - 1, index));
    if (withHaptic) this.triggerHaptic();

    this.currentSlideIndex.set(clamped);
    this.elapsedInSlideMs = 0;
    this.isManuallyPaused.set(false);

    const data = this.wrappedData();
    if (data && clamped > 0 && this.audioService.unlocked()) {
      this.audioService.syncToSlide(clamped, data);
    }

    const meta = this.slides[clamped];
    if (meta.durationMs <= 0) {
      this.activeProgress.set(100);
      this.stopProgressLoop();
    } else {
      this.activeProgress.set(0);
      this.startProgressLoop();
    }
  }

  nextSlide(): void {
    const idx = this.currentSlideIndex();
    if (idx === 0 && !this.audioService.unlocked()) {
      this.audioService.unlockAudio();
    }
    if (idx < this.totalSlides - 1) {
      this.goToSlide(idx + 1, true);
    }
  }

  previousSlide(): void {
    const idx = this.currentSlideIndex();
    if (idx > 0) {
      this.goToSlide(idx - 1, true);
    } else {
      this.goToSlide(0, false);
    }
  }

  restartWrapped(): void {
    this.goToSlide(0, true);
  }

  togglePause(): void {
    this.isManuallyPaused.update((v) => !v);
  }

  toggleMute(): void {
    this.audioService.toggleMute();
  }

  exitToDashboard(): void {
    this.stopProgressLoop();
    this.audioService.stopAndCleanup();
    this.router.navigate(['/dashboard']);
  }

  onPreviewAwardTrack(event: SlidePreviewTrackEvent): void {
    if (!this.audioService.unlocked()) {
      this.audioService.unlockAudio();
    }
    void this.audioService.playTrack(event);
  }

  formatarNumero(valor: number): string {
    return valor.toLocaleString('pt-BR');
  }

  segmentProgress(idx: number): number {
    const cur = this.currentSlideIndex();
    if (idx < cur) return 100;
    if (idx > cur) return 0;
    return this.activeProgress();
  }

  onStagePointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (this.isInteractiveTarget(event.target)) return;

    this.pointerActive = true;
    this.tapCancelled = false;
    this.pointerDownPos = { x: event.clientX, y: event.clientY };

    this.clearHoldTimer();
    this.holdTimeoutId = window.setTimeout(() => {
      if (this.pointerActive && !this.tapCancelled) {
        this.isHolding.set(true);
      }
    }, 180);
  }

  onStagePointerMove(event: PointerEvent): void {
    if (!this.pointerActive) return;
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 14 && !this.isHolding()) {
      this.tapCancelled = true;
      this.clearHoldTimer();
    }
  }

  onStagePointerUp(event: PointerEvent): void {
    if (!this.pointerActive) return;
    this.pointerActive = false;
    this.clearHoldTimer();

    if (this.isHolding()) {
      this.isHolding.set(false);
      return;
    }

    if (this.tapCancelled || this.isInteractiveTarget(event.target)) return;

    const stage = this.stageEl?.nativeElement;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const relativeX = event.clientX - rect.left;

    if (relativeX < rect.width / 3) {
      this.previousSlide();
    } else {
      this.nextSlide();
    }
  }

  onStagePointerCancel(): void {
    this.pointerActive = false;
    this.tapCancelled = true;
    this.clearHoldTimer();
    if (this.isHolding()) {
      this.isHolding.set(false);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeyDown(event: KeyboardEvent): void {
    if (this.loading() || !this.wrappedData()?.eligible) {
      if (event.code === 'Escape') {
        this.exitToDashboard();
      }
      return;
    }

    switch (event.code) {
      case 'ArrowRight':
        event.preventDefault();
        this.nextSlide();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        this.previousSlide();
        break;
      case 'Space':
        if (!(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLAnchorElement)) {
          event.preventDefault();
          this.togglePause();
        }
        break;
      case 'KeyM':
        event.preventDefault();
        this.toggleMute();
        break;
      case 'Escape':
        event.preventDefault();
        this.exitToDashboard();
        break;
    }
  }

  private startProgressLoop(): void {
    this.stopProgressLoop();
    if (typeof requestAnimationFrame !== 'function') return;

    this.zone.runOutsideAngular(() => {
      this.lastTickMs = performance.now();
      const step = (now: number) => {
        const dt = Math.min(100, Math.max(0, now - this.lastTickMs));
        this.lastTickMs = now;

        const meta = this.slides[this.currentSlideIndex()];
        if (!meta || meta.durationMs <= 0) {
          this.rafId = null;
          return;
        }

        if (!this.isEffectivelyPaused()) {
          this.elapsedInSlideMs += dt;
          const pct = Math.min(100, (this.elapsedInSlideMs / meta.durationMs) * 100);
          this.zone.run(() => {
            this.activeProgress.set(pct);
            if (pct >= 100) {
              this.nextSlide();
            }
          });
        }

        if (this.currentSlideIndex() === meta.index && meta.durationMs > 0) {
          this.rafId = requestAnimationFrame(step);
        }
      };

      this.rafId = requestAnimationFrame(step);
    });
  }

  private stopProgressLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private clearHoldTimer(): void {
    if (this.holdTimeoutId !== null) {
      clearTimeout(this.holdTimeoutId);
      this.holdTimeoutId = null;
    }
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('button, a, input, select, textarea, [data-interactive="true"]'));
  }

  private triggerHaptic(): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(15);
    }
  }
}
