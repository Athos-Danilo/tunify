import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  ListMusic,
  Loader2,
  LucideAngularModule,
  RotateCcw,
  Share2,
  Sparkles,
} from 'lucide-angular';
import { Wrapped2026Response } from '../../../core/models/wrapped.models';
import { AuthService } from '../../../core/services/auth.service';
import {
  WRAPPED_CARD_THEMES,
  WrappedCardRendererService,
  WrappedCardThemeId,
} from '../../../core/services/wrapped-card-renderer.service';
import { WrappedPlaylistService } from '../../../core/services/wrapped-playlist.service';
import { SlideChoreography, criarCoreografiaSlide } from './slide-helpers';

@Component({
  selector: 'app-slide-finale',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-finale">
      <div class="finale-header anim-fin">
        <span class="finale-badge">
          <lucide-icon [img]="icons.Sparkles" [size]="12"></lucide-icon>
          <span>GRAND FINALE • {{ data.journey.period_badge }}</span>
        </span>
        <h2 class="finale-title">Seu 2026 eternizado</h2>
      </div>

      <!-- Card 9:16 + Seletor de 4 Temas -->
      <div class="card-showcase anim-fin" data-interactive="true">
        <div class="card-preview-frame">
          @if (previewDataUrl(); as src) {
            <img [src]="src" alt="Prévia do card Tunify Wrapped 2026" class="card-preview-img" />
          } @else {
            <div class="card-preview-fallback" [attr.data-theme]="selectedTheme()">
              <span class="fp-badge">2026 • {{ data.journey.period_badge }}</span>
              <strong>{{ data.top_tracks[0]?.name || data.user.display_name }}</strong>
              <span>{{ data.immersion.total_minutes.toLocaleString('pt-BR') }} min</span>
              <small>{{ data.archetype.title }}</small>
            </div>
          }
        </div>

        <div class="card-controls">
          <div class="theme-pills" role="radiogroup" aria-label="Tema do card">
            @for (tema of themes; track tema.id) {
              <button
                type="button"
                class="theme-pill"
                role="radio"
                [attr.aria-checked]="selectedTheme() === tema.id"
                [class.active]="selectedTheme() === tema.id"
                (click)="selecionarTema(tema.id)"
              >
                <span
                  class="theme-swatch"
                  [style.background]="'linear-gradient(135deg,' + tema.swatch[0] + ',' + tema.swatch[1] + ')'"
                ></span>
                <span>{{ tema.label }}</span>
              </button>
            }
          </div>

          <div class="card-btn-row">
            <button
              type="button"
              class="card-action-btn primary"
              [disabled]="cardBusy()"
              (click)="baixarPng()"
            >
              <lucide-icon [img]="icons.Download" [size]="15"></lucide-icon>
              <span>Baixar PNG</span>
            </button>

            <button
              type="button"
              class="card-action-btn"
              [disabled]="cardBusy()"
              (click)="compartilharCard()"
            >
              <lucide-icon [img]="icons.Share2" [size]="15"></lucide-icon>
              <span>Compartilhar</span>
            </button>
          </div>

          @if (cardFeedback()) {
            <span class="card-feedback">{{ cardFeedback() }}</span>
          }
        </div>
      </div>

      <!-- Playlist Top 200 no Spotify -->
      <div class="playlist-box anim-fin" data-interactive="true">
        @if (playlistStatus() === 'idle') {
          <button type="button" class="playlist-cta-btn" (click)="criarPlaylistTop200()">
            <lucide-icon [img]="icons.ListMusic" [size]="17"></lucide-icon>
            <span>Criar Playlist Top 200 no Spotify</span>
          </button>
        } @else if (playlistStatus() === 'creating') {
          <div class="playlist-progress">
            <lucide-icon [img]="icons.Loader2" [size]="16" class="spin-icon"></lucide-icon>
            <span>{{ playlistProgressMsg() }}</span>
          </div>
        } @else if (playlistStatus() === 'success') {
          <div class="playlist-success">
            <div class="success-copy">
              <lucide-icon [img]="icons.CheckCircle2" [size]="17"></lucide-icon>
              <span>{{ playlistProgressMsg() }}</span>
            </div>
            @if (playlistUrl(); as url) {
              <a [href]="url" target="_blank" rel="noopener noreferrer" class="open-spotify-btn">
                <span>Abrir no Spotify</span>
                <lucide-icon [img]="icons.ExternalLink" [size]="14"></lucide-icon>
              </a>
            }
          </div>
        } @else if (playlistStatus() === 'error') {
          <div class="playlist-error">
            <p>{{ playlistError() }}</p>
            @if (playlistNeedsReconnect()) {
              <button type="button" class="retry-btn" (click)="reconectarSpotify()">
                Reconectar Spotify
              </button>
            } @else {
              <button type="button" class="retry-btn" (click)="criarPlaylistTop200()">
                Tentar novamente
              </button>
            }
          </div>
        }
      </div>

      <!-- Navegação final -->
      <div class="finale-nav-actions anim-fin" data-interactive="true">
        <button type="button" class="btn-nav-ghost" (click)="replay.emit()">
          <lucide-icon [img]="icons.RotateCcw" [size]="15"></lucide-icon>
          <span>Rever Wrapped</span>
        </button>
        <button type="button" class="btn-nav-ghost" (click)="exit.emit()">
          Voltar ao Dashboard
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex: 1;
        min-height: 0;
      }
      .slide-finale {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.68rem;
      }
      .finale-header {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
      }
      .finale-badge {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 0.28rem 0.72rem;
        border-radius: 999px;
        background: rgba(29, 185, 84, 0.22);
        border: 1px solid rgba(74, 222, 128, 0.4);
        color: #dcfce7;
        font-size: 0.64rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .finale-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.38rem, 5vw, 1.85rem);
        line-height: 1.08;
      }
      .card-showcase {
        display: grid;
        grid-template-columns: 92px 1fr;
        gap: 0.75rem;
        align-items: center;
        padding: 0.72rem;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.09);
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(14px);
      }
      .card-preview-frame {
        width: 92px;
        aspect-ratio: 9 / 16;
        border-radius: 12px;
        overflow: hidden;
        background: #071527;
        border: 1px solid rgba(255, 255, 255, 0.2);
        box-shadow: 0 12px 24px rgba(0, 0, 0, 0.45);
      }
      .card-preview-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .card-preview-fallback {
        width: 100%;
        height: 100%;
        padding: 0.45rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-size: 0.58rem;
        background: linear-gradient(155deg, #071527, #050914);

        &[data-theme='acid_pop'] {
          background: linear-gradient(155deg, #230b2e, #0d091c);
        }
        &[data-theme='obsidian_minimal'] {
          background: linear-gradient(155deg, #14171f, #090b10);
        }
        .fp-badge {
          font-weight: 700;
          color: #4ade80;
          font-size: 0.5rem;
        }
        strong {
          font-size: 0.66rem;
          line-height: 1.15;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      }
      .card-controls {
        display: flex;
        flex-direction: column;
        gap: 0.52rem;
        min-width: 0;
      }
      .theme-pills {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.36rem;
      }
      .theme-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 0.36rem 0.48rem;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(7, 11, 21, 0.48);
        color: rgba(255, 255, 255, 0.84);
        font-family: inherit;
        font-size: 0.68rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;

        &.active {
          border-color: #4ade80;
          background: rgba(29, 185, 84, 0.2);
          color: #ffffff;
        }
      }
      .theme-swatch {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .card-btn-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.42rem;
      }
      .card-action-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 0.54rem 0.45rem;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;

        &.primary {
          border: 0;
          background: #ffffff;
          color: #0b1120;
        }
        &:disabled {
          opacity: 0.55;
          cursor: wait;
        }
      }
      .card-feedback {
        font-size: 0.68rem;
        color: #bbf7d0;
      }
      .playlist-box {
        padding: 0.65rem 0.78rem;
        border-radius: 18px;
        background: rgba(7, 11, 21, 0.56);
        border: 1px solid rgba(255, 255, 255, 0.16);
      }
      .playlist-cta-btn {
        width: 100%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        padding: 0.82rem 1rem;
        border: 0;
        border-radius: 14px;
        background: linear-gradient(120deg, #1db954, #0285ff);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.88rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 10px 24px rgba(29, 185, 84, 0.28);
      }
      .playlist-progress {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 0.35rem 0;
        font-size: 0.82rem;
        font-weight: 600;
        color: #dbf1ff;
      }
      .spin-icon {
        animation: finaleSpin 1s linear infinite;
      }
      .playlist-success {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .success-copy {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.78rem;
          font-weight: 600;
          color: #bbf7d0;
        }
      }
      .open-spotify-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0.45rem 0.78rem;
        border-radius: 999px;
        background: #1db954;
        color: #052e16;
        font-size: 0.74rem;
        font-weight: 700;
        text-decoration: none;
        flex-shrink: 0;
      }
      .playlist-error {
        display: flex;
        flex-direction: column;
        gap: 0.45rem;

        p {
          margin: 0;
          font-size: 0.76rem;
          color: #fecdd3;
        }
      }
      .retry-btn {
        align-self: flex-start;
        padding: 0.42rem 0.85rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
      }
      .finale-nav-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }
      .btn-nav-ghost {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 0.65rem 0.7rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
      }
      @keyframes finaleSpin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class SlideFinaleComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) data!: Wrapped2026Response;
  @Input() paused = false;
  @Output() replay = new EventEmitter<void>();
  @Output() exit = new EventEmitter<void>();

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  private cardRenderer = inject(WrappedCardRendererService);
  private playlistService = inject(WrappedPlaylistService);
  private authService = inject(AuthService);

  readonly icons = {
    CheckCircle2,
    Download,
    ExternalLink,
    ListMusic,
    Loader2,
    RotateCcw,
    Share2,
    Sparkles,
  };
  readonly themes = WRAPPED_CARD_THEMES;

  readonly selectedTheme = signal<WrappedCardThemeId>('tunify_neon');
  readonly previewDataUrl = signal<string | null>(null);
  readonly cardBusy = signal(false);
  readonly cardFeedback = signal<string | null>(null);

  readonly playlistStatus = this.playlistService.status;
  readonly playlistProgressMsg = this.playlistService.progressMessage;
  readonly playlistUrl = this.playlistService.playlistUrl;
  readonly playlistError = this.playlistService.errorMessage;
  readonly playlistNeedsReconnect = this.playlistService.needsReconnect;

  private choreo?: SlideChoreography;
  private renderSeq = 0;

  ngOnInit(): void {
    void this.atualizarPreview(this.selectedTheme());
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const items = this.rootEl!.nativeElement.querySelectorAll('.anim-fin');
      if (items.length) {
        tl.from(items, { opacity: 0, y: 16, stagger: 0.08, duration: 0.4 });
      }
    });
    this.choreo.setPaused(this.paused);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['paused']) {
      this.choreo?.setPaused(this.paused);
    }
  }

  ngOnDestroy(): void {
    this.choreo?.revert();
  }

  selecionarTema(themeId: WrappedCardThemeId): void {
    this.selectedTheme.set(themeId);
    this.cardFeedback.set(null);
    void this.atualizarPreview(themeId);
  }

  async baixarPng(): Promise<void> {
    if (this.cardBusy()) return;
    this.cardBusy.set(true);
    this.cardFeedback.set(null);
    try {
      const blob = await this.cardRenderer.renderCardBlob(this.data, this.selectedTheme());
      this.cardRenderer.downloadCard(blob, `tunify-wrapped-2026-${this.selectedTheme()}.png`);
      this.cardFeedback.set('Card 9:16 baixado em alta definição!');
    } catch {
      this.cardFeedback.set('Não foi possível gerar o PNG agora.');
    } finally {
      this.cardBusy.set(false);
    }
  }

  async compartilharCard(): Promise<void> {
    if (this.cardBusy()) return;
    this.cardBusy.set(true);
    this.cardFeedback.set(null);
    try {
      const blob = await this.cardRenderer.renderCardBlob(this.data, this.selectedTheme());
      const res = await this.cardRenderer.shareCard(blob, this.data);
      this.cardFeedback.set(
        res === 'shared' ? 'Pronto para compartilhar!' : 'Imagem salva para você postar!'
      );
    } catch {
      this.cardFeedback.set('Não foi possível compartilhar agora.');
    } finally {
      this.cardBusy.set(false);
    }
  }

  criarPlaylistTop200(): void {
    void this.playlistService.criarPlaylistTop200(this.data);
  }

  reconectarSpotify(): void {
    this.authService.entrarComSpotify();
  }

  private async atualizarPreview(themeId: WrappedCardThemeId): Promise<void> {
    const seq = ++this.renderSeq;
    try {
      const url = await this.cardRenderer.renderCardDataUrl(this.data, themeId);
      if (seq === this.renderSeq && url && url !== 'data:,') {
        this.previewDataUrl.set(url);
      }
    } catch {
      // Mantém fallback CSS caso Canvas não esteja disponível (ex: jsdom)
    }
  }
}
