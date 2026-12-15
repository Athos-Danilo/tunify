import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  computed,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Calendar, Disc3, LucideAngularModule } from 'lucide-angular';
import { WrappedEraItem } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  iniciaisNome,
} from './slide-helpers';

@Component({
  selector: 'app-slide-eras',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-eras">
      <div class="eras-header anim-era">
        <h2 class="eras-title">Suas Eras de 2026</h2>
        <p class="eras-subtitle">{{ eras.length }} capítulos mensais. Toque em um mês para explorar:</p>
      </div>

      <div class="era-tabs anim-era" data-interactive="true" role="tablist" aria-label="Meses ativos">
        @for (era of eras; track era.mes; let i = $index) {
          <button
            type="button"
            class="era-tab-btn"
            role="tab"
            [attr.aria-selected]="selectedIndex() === i"
            [class.active]="selectedIndex() === i"
            (click)="selecionarEra(i)"
          >
            {{ era.label.slice(0, 3) }}
          </button>
        }
      </div>

      @if (activeEra(); as era) {
        <div class="era-spotlight anim-era">
          <div class="era-month-row">
            <span class="era-month-badge">
              <lucide-icon [img]="icons.Calendar" [size]="13"></lucide-icon>
              <span>{{ era.label }} 2026</span>
            </span>
            @if (era.top_artist) {
              <span class="era-mins">{{ era.top_artist.minutes }} min no #1</span>
            }
          </div>

          <div class="era-feature-block">
            @if (era.top_track?.album_cover_url || era.top_artist?.image_url; as cover) {
              <img [src]="cover" [alt]="era.top_track?.name || era.label" class="era-cover" />
            } @else {
              <div class="era-cover placeholder">
                <lucide-icon [img]="icons.Disc3" [size]="28"></lucide-icon>
              </div>
            }

            <div class="era-meta">
              <span class="meta-label">ARTISTA DO MÊS</span>
              <strong class="meta-artist">{{ era.top_artist?.name || '—' }}</strong>

              @if (era.top_track; as trk) {
                <span class="meta-label track-lbl">MÚSICA MAIS TOCADA</span>
                <span class="meta-track">{{ trk.name }}</span>
                <span class="meta-plays">{{ trk.plays }} plays no mês</span>
              }
            </div>
          </div>
        </div>
      }

      <div class="era-strip anim-era" data-interactive="true">
        @for (era of eras; track era.mes; let i = $index) {
          <button
            type="button"
            class="era-mini-row"
            [class.active]="selectedIndex() === i"
            (click)="selecionarEra(i)"
          >
            <span class="mini-mon">{{ era.label.slice(0, 3) }}</span>
            <span class="mini-art">{{ era.top_artist?.name || iniciais(era.label) }}</span>
            <span class="mini-trk">{{ era.top_track?.name || '' }}</span>
          </button>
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
      .slide-eras {
        width: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.72rem;
      }
      .eras-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.5rem, 5.5vw, 2rem);
        line-height: 1.1;
      }
      .eras-subtitle {
        margin: 0.3rem 0 0;
        font-size: 0.84rem;
        color: rgba(255, 255, 255, 0.8);
      }
      .era-tabs {
        display: flex;
        gap: 0.4rem;
        overflow-x: auto;
        scrollbar-width: none;
        padding-bottom: 2px;

        &::-webkit-scrollbar {
          display: none;
        }
      }
      .era-tab-btn {
        flex-shrink: 0;
        padding: 0.36rem 0.72rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.85);
        font-family: inherit;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.2s ease, transform 0.15s ease;

        &.active {
          background: #ffffff;
          color: #0b1120;
          border-color: #ffffff;
        }
      }
      .era-spotlight {
        padding: 0.9rem;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.11);
        border: 1px solid rgba(255, 255, 255, 0.2);
        backdrop-filter: blur(14px);
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
      }
      .era-month-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .era-month-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 0.74rem;
        font-weight: 700;
        color: #93c5fd;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }
      .era-mins {
        font-size: 0.72rem;
        color: rgba(255, 255, 255, 0.78);
      }
      .era-feature-block {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }
      .era-cover {
        width: 78px;
        height: 78px;
        border-radius: 14px;
        object-fit: cover;
        flex-shrink: 0;
        box-shadow: 0 12px 24px rgba(0, 0, 0, 0.45);

        &.placeholder {
          display: grid;
          place-items: center;
          background: rgba(255, 255, 255, 0.12);
        }
      }
      .era-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
        gap: 2px;
      }
      .meta-label {
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: rgba(255, 255, 255, 0.65);

        &.track-lbl {
          margin-top: 6px;
        }
      }
      .meta-artist {
        font-size: 1.06rem;
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .meta-track {
        font-size: 0.86rem;
        font-weight: 600;
        color: #bbf7d0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .meta-plays {
        font-size: 0.72rem;
        color: rgba(255, 255, 255, 0.72);
      }
      .era-strip {
        display: flex;
        flex-direction: column;
        gap: 0.36rem;
        max-height: 138px;
        overflow-y: auto;
        scrollbar-width: none;

        &::-webkit-scrollbar {
          display: none;
        }
      }
      .era-mini-row {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.44rem 0.72rem;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(7, 11, 21, 0.42);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.78rem;
        text-align: left;
        cursor: pointer;

        &.active {
          border-color: rgba(125, 211, 252, 0.55);
          background: rgba(2, 133, 255, 0.22);
        }

        .mini-mon {
          font-weight: 700;
          color: #93c5fd;
          width: 32px;
          flex-shrink: 0;
        }
        .mini-art {
          font-weight: 600;
          flex: 1;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .mini-trk {
          color: rgba(255, 255, 255, 0.66);
          max-width: 105px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 0.72rem;
        }
      }
    `,
  ],
})
export class SlideErasComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) eras: WrappedEraItem[] = [];
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  readonly icons = { Calendar, Disc3 };
  readonly iniciais = iniciaisNome;
  readonly selectedIndex = signal(0);
  readonly activeEra = computed(() => this.eras[this.selectedIndex()] ?? this.eras[0] ?? null);

  private choreo?: SlideChoreography;

  selecionarEra(idx: number): void {
    this.selectedIndex.set(idx);
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const els = this.rootEl!.nativeElement.querySelectorAll('.anim-era');
      if (els.length) {
        tl.from(els, { opacity: 0, y: 18, stagger: 0.09, duration: 0.42 });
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
