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
import gsap from 'gsap';
import { Disc3, LucideAngularModule, Sparkles } from 'lucide-angular';
import { WrappedTopTrack } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  dividirTextoSeguro,
  lancarConfete,
} from './slide-helpers';

@Component({
  selector: 'app-slide-top-track',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-top-track">
      @if (track; as trk) {
        <div class="track-pill anim-trk">
          <lucide-icon [img]="icons.Sparkles" [size]="13"></lucide-icon>
          <span>#1 MÚSICA DO ANO</span>
        </div>

        <div class="cover-stage anim-cover">
          <div class="cover-glow" aria-hidden="true"></div>
          @if (trk.album_cover_url) {
            <img [src]="trk.album_cover_url" [alt]="trk.name" class="cover-art-3d" />
          } @else {
            <div class="cover-art-3d fallback">
              <lucide-icon [img]="icons.Disc3" [size]="48"></lucide-icon>
            </div>
          }
        </div>

        <div class="track-headings">
          <h2 #titleEl class="track-title">{{ trk.name }}</h2>
          <p class="track-artist anim-trk">{{ trk.artist_name }}</p>
        </div>

        <div class="track-metrics anim-trk">
          <div class="metric-box">
            <strong>{{ trk.total_plays }}x</strong>
            <span>plays</span>
          </div>
          <div class="metric-box">
            <strong>{{ tempoFormatado(trk.total_minutes) }}</strong>
            <span>ouvindo só ela</span>
          </div>
          <div class="metric-box">
            <strong>{{ trk.months_present }}</strong>
            <span>meses no topo</span>
          </div>
        </div>
      } @else {
        <p>Nenhuma música registrada ainda.</p>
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
      .slide-top-track {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 0.88rem;
        perspective: 900px;
      }
      .track-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.35rem 0.85rem;
        border-radius: 999px;
        background: rgba(236, 72, 153, 0.25);
        border: 1px solid rgba(244, 114, 182, 0.45);
        color: #fce7f3;
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .cover-stage {
        position: relative;
        width: clamp(148px, 42vw, 196px);
        height: clamp(148px, 42vw, 196px);
        display: grid;
        place-items: center;
      }
      .cover-glow {
        position: absolute;
        inset: -16px;
        border-radius: 28px;
        background: radial-gradient(circle, rgba(236, 72, 153, 0.55), rgba(59, 130, 246, 0.32), transparent 72%);
        filter: blur(18px);
      }
      .cover-art-3d {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 22px;
        object-fit: cover;
        border: 1.5px solid rgba(255, 255, 255, 0.42);
        box-shadow: 0 24px 50px rgba(0, 0, 0, 0.62);

        &.fallback {
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #ec4899, #6366f1);
        }
      }
      .track-headings {
        max-width: 100%;
      }
      .track-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.5rem, 5.5vw, 2.05rem);
        line-height: 1.1;
      }
      .track-artist {
        margin: 0.35rem 0 0;
        font-size: 0.96rem;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.84);
      }
      .track-metrics {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.5rem;
      }
      .metric-box {
        padding: 0.7rem 0.4rem;
        border-radius: 16px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(12px);
        display: flex;
        flex-direction: column;
        gap: 2px;

        strong {
          font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
          font-size: 1.2rem;
        }
        span {
          font-size: 0.68rem;
          color: rgba(255, 255, 255, 0.78);
        }
      }
    `,
  ],
})
export class SlideTopTrackComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() track: WrappedTopTrack | null = null;
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;
  @ViewChild('titleEl') titleEl?: ElementRef<HTMLElement>;

  readonly icons = { Disc3, Sparkles };
  private choreo?: SlideChoreography;

  tempoFormatado(totalMinutes: number): string {
    if (totalMinutes >= 60) {
      const h = (totalMinutes / 60).toFixed(1).replace('.', ',');
      return `${h}h`;
    }
    return `${totalMinutes}m`;
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const cover = root.querySelector('.anim-cover');
      const art = root.querySelector('.cover-art-3d');
      const others = root.querySelectorAll('.anim-trk');
      const split = dividirTextoSeguro(this.titleEl?.nativeElement, { type: 'words' });

      if (cover) {
        tl.from(cover, { scale: 0.68, rotationY: -18, opacity: 0, duration: 0.62, ease: 'back.out(1.4)' });
      }
      if (split?.words?.length) {
        tl.from(split.words, { opacity: 0, y: 18, stagger: 0.05, duration: 0.4 }, '-=0.25');
      }
      if (others.length) {
        tl.from(others, { opacity: 0, y: 14, stagger: 0.08, duration: 0.38 }, '-=0.2');
      }
      if (art) {
        gsap.to(art, {
          y: -6,
          rotationZ: 1.5,
          duration: 2.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }
    });
    this.choreo.setPaused(this.paused);
    if (this.track) {
      lancarConfete(['#ec4899', '#8b5cf6', '#38bdf8', '#ffffff'], { particleCount: 65, spread: 80 });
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
