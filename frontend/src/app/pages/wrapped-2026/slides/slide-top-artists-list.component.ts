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
import { LucideAngularModule, Users } from 'lucide-angular';
import { WrappedTopArtist } from '../../../core/models/wrapped.models';
import { SlideChoreography, criarCoreografiaSlide, iniciaisNome } from './slide-helpers';

@Component({
  selector: 'app-slide-top-artists-list',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-top-artists">
      <div class="list-header anim-head">
        <span class="list-badge">
          <lucide-icon [img]="icons.Users" [size]="13"></lucide-icon>
          <span>TOP 5 ARTISTAS</span>
        </span>
        <h2 class="list-title">Quem comandou suas playlists</h2>
      </div>

      <div class="artists-stack">
        @for (art of artists; track art.rank) {
          <div class="artist-row" [class.is-first]="art.rank === 1">
            <span class="rank-num">#{{ art.rank }}</span>

            @if (art.image_url) {
              <img [src]="art.image_url" [alt]="art.name" class="art-avatar" />
            } @else {
              <span class="art-avatar fallback">{{ iniciais(art.name) }}</span>
            }

            <div class="art-info">
              <div class="art-top">
                <strong class="art-name">{{ art.name }}</strong>
                <span class="art-min">{{ art.total_minutes.toLocaleString('pt-BR') }} min</span>
              </div>
              <div class="bar-bg">
                <div class="bar-progress" [style.width.%]="barWidth(art.total_minutes)"></div>
              </div>
            </div>
          </div>
        }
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
      .slide-top-artists {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.9rem;
      }
      .list-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.32rem 0.76rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.2);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .list-title {
        margin: 0.45rem 0 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.45rem, 5.2vw, 1.9rem);
        line-height: 1.12;
      }
      .artists-stack {
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
      }
      .artist-row {
        display: flex;
        align-items: center;
        gap: 0.72rem;
        padding: 0.58rem 0.78rem;
        border-radius: 16px;
        background: rgba(255, 255, 255, 0.09);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(12px);

        &.is-first {
          background: rgba(29, 185, 84, 0.2);
          border-color: rgba(74, 222, 128, 0.45);
        }
      }
      .rank-num {
        width: 24px;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: 0.96rem;
        font-weight: 700;
        color: #93c5fd;
        flex-shrink: 0;
      }
      .art-avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 1.5px solid rgba(255, 255, 255, 0.35);

        &.fallback {
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #0285ff, #6366f1);
          font-size: 0.8rem;
          font-weight: 700;
        }
      }
      .art-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .art-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }
      .art-name {
        font-size: 0.9rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .art-min {
        font-size: 0.74rem;
        color: rgba(255, 255, 255, 0.78);
        flex-shrink: 0;
      }
      .bar-bg {
        height: 6px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        overflow: hidden;
      }
      .bar-progress {
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, #38bdf8, #4ade80);
        transform-origin: left center;
      }
    `,
  ],
})
export class SlideTopArtistsListComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) artists: WrappedTopArtist[] = [];
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  readonly icons = { Users };
  readonly iniciais = iniciaisNome;
  private choreo?: SlideChoreography;

  barWidth(minutes: number): number {
    const maxMin = Math.max(1, ...(this.artists.map((a) => a.total_minutes)));
    return Math.max(14, Math.round((minutes / maxMin) * 100));
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const head = root.querySelector('.anim-head');
      const rows = Array.from(root.querySelectorAll('.artist-row')).reverse();
      const bars = Array.from(root.querySelectorAll('.bar-progress')).reverse();

      if (head) tl.from(head, { opacity: 0, y: 14, duration: 0.35 });
      if (rows.length) {
        tl.from(rows, { opacity: 0, x: -24, stagger: 0.09, duration: 0.4 }, '-=0.15');
      }
      if (bars.length) {
        tl.from(bars, { scaleX: 0, stagger: 0.08, duration: 0.55 }, '-=0.3');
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
}
