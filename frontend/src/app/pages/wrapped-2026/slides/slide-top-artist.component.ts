import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Award, Crown, LucideAngularModule } from 'lucide-angular';
import { WrappedTopArtist } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  dividirTextoSeguro,
  iniciaisNome,
  lancarConfete,
} from './slide-helpers';

@Component({
  selector: 'app-slide-top-artist',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-top-artist">
      @if (artist; as art) {
        <div class="crown-pill anim-art">
          <lucide-icon [img]="icons.Crown" [size]="14"></lucide-icon>
          <span>#1 ARTISTA DO ANO</span>
        </div>

        <div class="portrait-wrap anim-portrait">
          <div class="portrait-halo" aria-hidden="true"></div>
          @if (art.image_url) {
            <img [src]="art.image_url" [alt]="art.name" class="portrait-img" />
          } @else {
            <div class="portrait-img fallback">{{ iniciais(art.name) }}</div>
          }
        </div>

        <h2 #nameEl class="artist-name">{{ art.name }}</h2>

        <div class="artist-stats-grid anim-art">
          <div class="stat-box">
            <strong>{{ art.total_minutes.toLocaleString('pt-BR') }}</strong>
            <span>minutos</span>
          </div>
          <div class="stat-box">
            <strong>{{ art.dominance_pct }}%</strong>
            <span>do seu Top 15</span>
          </div>
        </div>

        <div class="loyalty-pill anim-art">
          <lucide-icon [img]="icons.Award" [size]="15"></lucide-icon>
          <span>Índice de Lealdade: <strong>{{ art.months_in_top15 }}</strong> meses no seu Top 15</span>
        </div>
      } @else {
        <p class="empty-msg">Nenhum artista registrado neste período.</p>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex: 1;
        min-height: 0;
      }
      .slide-top-artist {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 0.85rem;
      }
      .crown-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.36rem 0.86rem;
        border-radius: 999px;
        background: rgba(29, 185, 84, 0.24);
        border: 1px solid rgba(74, 222, 128, 0.45);
        color: #dcfce7;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .portrait-wrap {
        position: relative;
        width: clamp(132px, 36vw, 176px);
        height: clamp(132px, 36vw, 176px);
        display: grid;
        place-items: center;
      }
      .portrait-halo {
        position: absolute;
        inset: -14px;
        border-radius: 50%;
        background: conic-gradient(from 0deg, #1db954, #0285ff, #a855f7, #1db954);
        filter: blur(14px);
        opacity: 0.72;
      }
      .portrait-img {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        border: 3px solid rgba(255, 255, 255, 0.85);
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);

        &.fallback {
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #0285ff, #1db954);
          font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
          font-size: 2.6rem;
          font-weight: 700;
        }
      }
      .artist-name {
        margin: 0.1rem 0 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.7rem, 6.2vw, 2.3rem);
        line-height: 1.08;
      }
      .artist-stats-grid {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.65rem;
      }
      .stat-box {
        padding: 0.78rem 0.65rem;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(12px);
        display: flex;
        flex-direction: column;
        gap: 2px;

        strong {
          font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
          font-size: 1.45rem;
        }
        span {
          font-size: 0.74rem;
          color: rgba(255, 255, 255, 0.78);
        }
      }
      .loyalty-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.45rem 0.9rem;
        border-radius: 999px;
        background: rgba(7, 11, 21, 0.52);
        border: 1px solid rgba(255, 255, 255, 0.16);
        font-size: 0.78rem;
      }
      .empty-msg {
        color: rgba(255, 255, 255, 0.75);
      }
    `,
  ],
})
export class SlideTopArtistComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() artist: WrappedTopArtist | null = null;
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;
  @ViewChild('nameEl') nameEl?: ElementRef<HTMLElement>;

  readonly icons = { Award, Crown };
  readonly iniciais = iniciaisNome;
  private choreo?: SlideChoreography;

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const portrait = root.querySelector('.anim-portrait');
      const others = root.querySelectorAll('.anim-art');
      const split = dividirTextoSeguro(this.nameEl?.nativeElement, { type: 'words' });

      if (portrait) {
        tl.from(portrait, { scale: 0.65, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' });
      }
      if (split?.words?.length) {
        tl.from(split.words, { opacity: 0, y: 20, stagger: 0.06, duration: 0.42 }, '-=0.25');
      }
      if (others.length) {
        tl.from(others, { opacity: 0, y: 16, stagger: 0.08, duration: 0.4 }, '-=0.2');
      }
    });
    this.choreo.setPaused(this.paused);
    if (this.artist) {
      lancarConfete(['#1db954', '#0285ff', '#7dd3fc', '#ffffff'], { particleCount: 50 });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['paused']) {
      this.choreo?.setPaused(this.paused);
    }
  }

  ngOnDestroy(): void {
    this.choreo?.revert();
  }
}
