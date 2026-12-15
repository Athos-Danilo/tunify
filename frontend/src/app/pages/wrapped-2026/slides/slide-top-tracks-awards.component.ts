import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, Music, ShieldCheck, Zap } from 'lucide-angular';
import {
  WrappedSpecialAwards,
  WrappedTopTrack,
} from '../../../core/models/wrapped.models';
import { SlideChoreography, criarCoreografiaSlide } from './slide-helpers';

export interface SlidePreviewTrackEvent {
  spotifyId: string;
  name: string;
  artistName: string;
  durationMs: number;
}

@Component({
  selector: 'app-slide-top-tracks-awards',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-tracks-awards">
      <h2 class="ta-title anim-ta">Top 5 Músicas</h2>

      <div class="tracks-list">
        @for (trk of tracks; track trk.spotify_id) {
          <div class="trk-row anim-ta" [class.is-top1]="trk.rank === 1">
            <span class="trk-rank">#{{ trk.rank }}</span>
            @if (trk.album_cover_url) {
              <img [src]="trk.album_cover_url" [alt]="trk.name" class="trk-cover" />
            } @else {
              <span class="trk-cover fallback">
                <lucide-icon [img]="icons.Music" [size]="15"></lucide-icon>
              </span>
            }
            <div class="trk-copy">
              <strong>{{ trk.name }}</strong>
              <span>{{ trk.artist_name }}</span>
            </div>
            <span class="trk-plays">{{ trk.total_plays }}x</span>
          </div>
        }
      </div>

      @if (activeMonthsCount >= 2 && (awards.faithful_track || awards.flash_obsession)) {
        <div class="awards-grid" data-interactive="true">
          @if (awards.faithful_track; as fiel) {
            <button
              type="button"
              class="award-card faithful anim-award"
              (click)="tocarPremio(fiel.spotify_id, fiel.name, fiel.artist_name)"
            >
              <span class="award-head">
                <lucide-icon [img]="icons.ShieldCheck" [size]="15"></lucide-icon>
                <span>A FIEL ESCUDEIRA</span>
              </span>
              <strong class="award-song">{{ fiel.name }}</strong>
              <span class="award-detail">{{ fiel.months_present }} meses no ranking • {{ fiel.total_plays }} plays</span>
            </button>
          }

          @if (awards.flash_obsession; as surto) {
            <button
              type="button"
              class="award-card flash anim-award"
              (click)="tocarPremio(surto.spotify_id, surto.name, surto.artist_name)"
            >
              <span class="award-head">
                <lucide-icon [img]="icons.Zap" [size]="15"></lucide-icon>
                <span>O SURTO RELÂMPAGO</span>
              </span>
              <strong class="award-song">{{ surto.name }}</strong>
              <span class="award-detail">{{ surto.peak_month_plays }} plays só em {{ surto.peak_month_label }}</span>
            </button>
          }
        </div>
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
      .slide-tracks-awards {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.72rem;
      }
      .ta-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.42rem, 5vw, 1.85rem);
        line-height: 1.1;
      }
      .tracks-list {
        display: flex;
        flex-direction: column;
        gap: 0.42rem;
      }
      .trk-row {
        display: flex;
        align-items: center;
        gap: 0.62rem;
        padding: 0.46rem 0.7rem;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.13);
        backdrop-filter: blur(10px);

        &.is-top1 {
          background: rgba(20, 184, 166, 0.22);
          border-color: rgba(45, 212, 191, 0.45);
        }
      }
      .trk-rank {
        width: 22px;
        font-weight: 700;
        font-size: 0.84rem;
        color: #93c5fd;
        flex-shrink: 0;
      }
      .trk-cover {
        width: 34px;
        height: 34px;
        border-radius: 8px;
        object-fit: cover;
        flex-shrink: 0;

        &.fallback {
          display: grid;
          place-items: center;
          background: rgba(255, 255, 255, 0.14);
        }
      }
      .trk-copy {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;

        strong {
          font-size: 0.84rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        span {
          font-size: 0.72rem;
          color: rgba(255, 255, 255, 0.72);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
      .trk-plays {
        font-size: 0.76rem;
        font-weight: 700;
        color: #bbf7d0;
        flex-shrink: 0;
      }
      .awards-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.52rem;
        margin-top: 0.15rem;
      }
      .award-card {
        padding: 0.72rem 0.75rem;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(7, 11, 21, 0.56);
        backdrop-filter: blur(12px);
        color: #ffffff;
        font-family: inherit;
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 4px;
        cursor: pointer;
        transition: transform 0.18s ease, border-color 0.2s ease;

        &:hover {
          transform: translateY(-2px);
        }
        &.faithful {
          border-color: rgba(56, 189, 248, 0.42);
          .award-head {
            color: #7dd3fc;
          }
        }
        &.flash {
          border-color: rgba(251, 191, 36, 0.42);
          .award-head {
            color: #fde047;
          }
        }
      }
      .award-head {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.08em;
      }
      .award-song {
        font-size: 0.8rem;
        line-height: 1.2;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .award-detail {
        font-size: 0.68rem;
        color: rgba(255, 255, 255, 0.75);
      }
    `,
  ],
})
export class SlideTopTracksAwardsComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) tracks: WrappedTopTrack[] = [];
  @Input({ required: true }) awards!: WrappedSpecialAwards;
  @Input() activeMonthsCount = 0;
  @Input() paused = false;
  @Output() previewTrack = new EventEmitter<SlidePreviewTrackEvent>();

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  readonly icons = { Music, ShieldCheck, Zap };
  private choreo?: SlideChoreography;

  tocarPremio(spotifyId: string, name: string, artistName: string): void {
    this.previewTrack.emit({ spotifyId, name, artistName, durationMs: 200_000 });
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const items = root.querySelectorAll('.anim-ta');
      const awards = root.querySelectorAll('.anim-award');

      if (items.length) {
        tl.from(items, { opacity: 0, y: 14, stagger: 0.06, duration: 0.36 });
      }
      if (awards.length) {
        tl.from(
          awards,
          { opacity: 0, rotateX: -35, y: 16, stagger: 0.12, duration: 0.48, ease: 'back.out(1.4)' },
          '-=0.1'
        );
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
