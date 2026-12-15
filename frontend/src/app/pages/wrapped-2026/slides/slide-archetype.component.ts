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
import {
  Compass,
  Crown,
  Disc3,
  LucideAngularModule,
  LucideIconData,
  Repeat,
  Sparkles,
  Zap,
} from 'lucide-angular';
import { WrappedArchetype } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  dividirTextoSeguro,
} from './slide-helpers';

const ARCHETYPE_ICONS: Record<string, LucideIconData> = {
  monogamous: Crown,
  replay_addict: Repeat,
  chameleon: Sparkles,
  explorer: Compass,
  marathoner: Zap,
  curator: Disc3,
};

@Component({
  selector: 'app-slide-archetype',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-archetype">
      <div class="holo-card anim-holo">
        <div class="holo-sheen" aria-hidden="true"></div>

        <div class="holo-top">
          <span class="holo-tag">SEU ARQUÉTIPO TUNIFY</span>
          <div class="holo-icon-ring">
            <lucide-icon [img]="iconeDoPerfil" [size]="28"></lucide-icon>
          </div>
        </div>

        <h2 #titleEl class="archetype-title">{{ archetype.title }}</h2>
        <p class="archetype-subtitle anim-hl">{{ archetype.subtitle }}</p>

        <div class="highlights-list">
          @for (hl of archetype.highlights; track hl) {
            <div class="hl-pill anim-hl">
              <span class="hl-dot" aria-hidden="true">✦</span>
              <span>{{ hl }}</span>
            </div>
          }
        </div>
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
      .slide-archetype {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .holo-card {
        position: relative;
        width: 100%;
        padding: 1.45rem 1.25rem;
        border-radius: 26px;
        background: linear-gradient(
          145deg,
          rgba(139, 92, 246, 0.28),
          rgba(29, 185, 84, 0.18) 55%,
          rgba(6, 182, 212, 0.28)
        );
        border: 1.5px solid rgba(255, 255, 255, 0.32);
        backdrop-filter: blur(18px);
        box-shadow: 0 26px 60px rgba(0, 0, 0, 0.55), inset 0 0 26px rgba(255, 255, 255, 0.08);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }
      .holo-sheen {
        position: absolute;
        inset: -40%;
        background: linear-gradient(
          115deg,
          transparent 35%,
          rgba(255, 255, 255, 0.18) 50%,
          transparent 65%
        );
        pointer-events: none;
      }
      .holo-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .holo-tag {
        padding: 0.32rem 0.72rem;
        border-radius: 999px;
        background: rgba(11, 17, 32, 0.52);
        border: 1px solid rgba(255, 255, 255, 0.22);
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: #e9d5ff;
      }
      .holo-icon-ring {
        width: 52px;
        height: 52px;
        border-radius: 16px;
        display: grid;
        place-items: center;
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.32);
        color: #ffffff;
      }
      .archetype-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.65rem, 6vw, 2.2rem);
        line-height: 1.08;
      }
      .archetype-subtitle {
        margin: 0;
        font-size: 0.94rem;
        line-height: 1.48;
        color: rgba(255, 255, 255, 0.88);
      }
      .highlights-list {
        display: flex;
        flex-direction: column;
        gap: 0.48rem;
        margin-top: 0.25rem;
      }
      .hl-pill {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        padding: 0.62rem 0.82rem;
        border-radius: 14px;
        background: rgba(7, 11, 21, 0.5);
        border: 1px solid rgba(255, 255, 255, 0.15);
        font-size: 0.82rem;
        font-weight: 600;

        .hl-dot {
          color: #4ade80;
          flex-shrink: 0;
        }
      }
    `,
  ],
})
export class SlideArchetypeComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) archetype!: WrappedArchetype;
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;
  @ViewChild('titleEl') titleEl?: ElementRef<HTMLElement>;

  private choreo?: SlideChoreography;

  get iconeDoPerfil(): LucideIconData {
    return ARCHETYPE_ICONS[this.archetype.id] ?? Sparkles;
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const card = root.querySelector('.anim-holo');
      const sheen = root.querySelector('.holo-sheen');
      const hls = root.querySelectorAll('.anim-hl');
      const split = dividirTextoSeguro(this.titleEl?.nativeElement, { type: 'words' });

      if (card) {
        tl.from(card, { opacity: 0, scale: 0.88, y: 24, duration: 0.55, ease: 'back.out(1.3)' });
      }
      if (split?.words?.length) {
        tl.from(split.words, { opacity: 0, y: 18, stagger: 0.06, duration: 0.42 }, '-=0.25');
      }
      if (hls.length) {
        tl.from(hls, { opacity: 0, x: -14, stagger: 0.08, duration: 0.36 }, '-=0.2');
      }
      if (sheen) {
        gsap.fromTo(
          sheen,
          { xPercent: -65 },
          { xPercent: 65, duration: 3.6, repeat: -1, yoyo: true, ease: 'sine.inOut' }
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
