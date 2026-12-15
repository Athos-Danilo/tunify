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
import { Disc3, LucideAngularModule } from 'lucide-angular';
import { WrappedTopAlbum } from '../../../core/models/wrapped.models';
import { SlideChoreography, criarCoreografiaSlide } from './slide-helpers';

@Component({
  selector: 'app-slide-top-albums',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-top-albums">
      <div class="alb-head anim-alb">
        <span class="alb-badge">
          <lucide-icon [img]="icons.Disc3" [size]="13"></lucide-icon>
          <span>TOP ÁLBUNS DE 2026</span>
        </span>
        <h2 class="alb-title">Os discos que você mais girou</h2>
      </div>

      @if (albums.length > 0) {
        <div class="vinyl-stack">
          @for (alb of albums; track alb.rank) {
            <div class="vinyl-card anim-alb" [class.is-first]="alb.rank === 1">
              <div class="sleeve-stage">
                <div class="vinyl-disc" aria-hidden="true">
                  <div class="vinyl-label"></div>
                </div>
                @if (alb.album_cover_url) {
                  <img [src]="alb.album_cover_url" [alt]="alb.album_name" class="sleeve-cover" />
                } @else {
                  <div class="sleeve-cover fallback">
                    <lucide-icon [img]="icons.Disc3" [size]="24"></lucide-icon>
                  </div>
                }
              </div>

              <div class="alb-meta">
                <span class="alb-rank">#{{ alb.rank }}</span>
                <strong class="alb-name">{{ alb.album_name }}</strong>
                <span class="alb-artist">{{ alb.artist_name }}</span>
                <span class="alb-stats">
                  {{ alb.total_plays }} plays • {{ alb.unique_tracks_played }} faixas
                </span>
              </div>
            </div>
          }
        </div>
      } @else {
        <p class="empty-msg">Nenhum álbum agrupado neste período.</p>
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
      .slide-top-albums {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.9rem;
      }
      .alb-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.34rem 0.78rem;
        border-radius: 999px;
        background: rgba(249, 115, 22, 0.22);
        border: 1px solid rgba(251, 146, 60, 0.42);
        color: #ffedd5;
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .alb-title {
        margin: 0.45rem 0 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.42rem, 5vw, 1.88rem);
        line-height: 1.12;
      }
      .vinyl-stack {
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
      }
      .vinyl-card {
        display: flex;
        align-items: center;
        gap: 0.95rem;
        padding: 0.75rem 0.88rem;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(12px);

        &.is-first {
          background: rgba(249, 115, 22, 0.2);
          border-color: rgba(251, 146, 60, 0.48);
        }
      }
      .sleeve-stage {
        position: relative;
        width: 82px;
        height: 64px;
        flex-shrink: 0;
      }
      .vinyl-disc {
        position: absolute;
        left: 18px;
        top: 2px;
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: repeating-radial-gradient(
          circle,
          #111827 0 4px,
          #273248 5px,
          #090d16 6px
        );
        border: 1px solid rgba(255, 255, 255, 0.22);
        display: grid;
        place-items: center;
        box-shadow: 0 8px 18px rgba(0, 0, 0, 0.5);
      }
      .vinyl-label {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: linear-gradient(135deg, #f97316, #ec4899);
        border: 2px solid #0b1120;
      }
      .sleeve-cover {
        position: relative;
        z-index: 2;
        width: 64px;
        height: 64px;
        border-radius: 12px;
        object-fit: cover;
        box-shadow: 0 10px 22px rgba(0, 0, 0, 0.55);

        &.fallback {
          display: grid;
          place-items: center;
          background: rgba(255, 255, 255, 0.15);
        }
      }
      .alb-meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .alb-rank {
        font-size: 0.7rem;
        font-weight: 700;
        color: #fdba74;
      }
      .alb-name {
        font-size: 0.94rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .alb-artist {
        font-size: 0.78rem;
        color: rgba(255, 255, 255, 0.8);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .alb-stats {
        font-size: 0.72rem;
        color: rgba(255, 255, 255, 0.68);
      }
      .empty-msg {
        color: rgba(255, 255, 255, 0.75);
      }
    `,
  ],
})
export class SlideTopAlbumsComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) albums: WrappedTopAlbum[] = [];
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  readonly icons = { Disc3 };
  private choreo?: SlideChoreography;

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const cards = root.querySelectorAll('.anim-alb');
      const discs = root.querySelectorAll('.vinyl-disc');

      if (cards.length) {
        tl.from(cards, { opacity: 0, y: 18, stagger: 0.1, duration: 0.42 });
      }
      if (discs.length) {
        tl.from(
          discs,
          { x: -18, rotation: -120, stagger: 0.1, duration: 0.65, ease: 'back.out(1.2)' },
          0.2
        );
        gsap.to(discs, {
          rotation: '+=360',
          duration: 12,
          repeat: -1,
          ease: 'none',
        });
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
