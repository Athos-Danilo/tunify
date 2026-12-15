import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Flame, Headphones, LucideAngularModule } from 'lucide-angular';
import { WrappedImmersion, WrappedJourney } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  prefersReducedMotion,
} from './slide-helpers';

@Component({
  selector: 'app-slide-immersion',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-immersion">
      <div class="immersion-badge anim-in">
        <lucide-icon [img]="icons.Headphones" [size]="13"></lucide-icon>
        <span>{{ journey.period_badge }}</span>
      </div>

      <p class="immersion-headline anim-in">{{ journey.intro_headline }}</p>

      <div class="counter-card anim-in">
        <span class="counter-label">TEMPO DE IMERSÃO</span>
        <strong class="counter-value">{{ displayedMinutes().toLocaleString('pt-BR') }}</strong>
        <span class="counter-unit">minutos ouvidos em 2026</span>
        <div class="counter-chips">
          <span>{{ immersion.total_hours }}h totais</span>
          <span>{{ immersion.equivalent_days }} dias seguidos</span>
        </div>
      </div>

      <p class="fun-eq anim-in">✦ {{ immersion.fun_comparison }}</p>

      @if (immersion.peak_month; as pico) {
        <div class="peak-pill anim-in">
          <lucide-icon [img]="icons.Flame" [size]="15"></lucide-icon>
          <span>Mês de Ouro: <strong>{{ pico.label }}</strong> ({{ pico.minutes.toLocaleString('pt-BR') }} min)</span>
        </div>
      }

      @if (immersion.monthly_series.length > 0) {
        <div class="mini-chart anim-in" aria-label="Minutos ouvidos por mês">
          @for (pt of immersion.monthly_series; track pt.mes) {
            <div
              class="bar-col"
              [class.is-peak]="immersion.peak_month?.mes === pt.mes"
            >
              <div class="bar-track">
                <div
                  class="bar-fill"
                  [style.height.%]="barHeightPct(pt.minutes)"
                ></div>
              </div>
              <span class="bar-label">{{ pt.label }}</span>
            </div>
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
      .slide-immersion {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.72rem;
      }
      .immersion-badge {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.34rem 0.78rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.22);
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .immersion-headline {
        margin: 0;
        font-size: 0.92rem;
        line-height: 1.42;
        color: rgba(255, 255, 255, 0.9);
      }
      .counter-card {
        padding: 1rem 1.1rem;
        border-radius: 22px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.18);
        backdrop-filter: blur(14px);
        display: flex;
        flex-direction: column;
        gap: 0.22rem;
      }
      .counter-label {
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.14em;
        color: #93c5fd;
      }
      .counter-value {
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(2.15rem, 8vw, 2.9rem);
        line-height: 1.02;
        background: linear-gradient(90deg, #ffffff, #7dd3fc 70%, #4ade80);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
      .counter-unit {
        font-size: 0.84rem;
        color: rgba(255, 255, 255, 0.82);
      }
      .counter-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
        margin-top: 0.35rem;

        span {
          padding: 0.24rem 0.62rem;
          border-radius: 999px;
          background: rgba(11, 17, 32, 0.48);
          border: 1px solid rgba(255, 255, 255, 0.14);
          font-size: 0.72rem;
          font-weight: 600;
        }
      }
      .fun-eq {
        margin: 0;
        font-size: 0.82rem;
        color: #bbf7d0;
        font-weight: 600;
      }
      .peak-pill {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.42rem 0.82rem;
        border-radius: 999px;
        background: rgba(245, 158, 11, 0.18);
        border: 1px solid rgba(251, 191, 36, 0.35);
        color: #fef3c7;
        font-size: 0.76rem;
      }
      .mini-chart {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 6px;
        align-items: end;
        height: 82px;
        padding: 0.65rem 0.75rem 0.5rem;
        border-radius: 18px;
        background: rgba(7, 11, 21, 0.48);
        border: 1px solid rgba(255, 255, 255, 0.12);
      }
      .bar-col {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;

        &.is-peak .bar-fill {
          background: linear-gradient(to top, #1db954, #fde047);
          box-shadow: 0 0 12px rgba(74, 222, 128, 0.5);
        }
        &.is-peak .bar-label {
          color: #fde68a;
          font-weight: 700;
        }
      }
      .bar-track {
        width: 100%;
        max-width: 22px;
        flex: 1;
        display: flex;
        align-items: flex-end;
      }
      .bar-fill {
        width: 100%;
        min-height: 6px;
        border-radius: 6px 6px 3px 3px;
        background: linear-gradient(to top, #0285ff, #38bdf8);
        transform-origin: bottom center;
      }
      .bar-label {
        font-size: 0.6rem;
        color: rgba(255, 255, 255, 0.7);
      }
    `,
  ],
})
export class SlideImmersionComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) journey!: WrappedJourney;
  @Input({ required: true }) immersion!: WrappedImmersion;
  @Input() paused = false;

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;

  readonly icons = { Flame, Headphones };
  readonly displayedMinutes = signal(0);
  private choreo?: SlideChoreography;

  barHeightPct(minutes: number): number {
    const maxMin = Math.max(1, ...this.immersion.monthly_series.map((p) => p.minutes));
    return Math.max(10, Math.round((minutes / maxMin) * 100));
  }

  ngAfterViewInit(): void {
    const target = this.immersion.total_minutes;
    if (prefersReducedMotion()) {
      this.displayedMinutes.set(target);
      return;
    }

    this.displayedMinutes.set(0);
    const counter = { val: 0 };

    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const root = this.rootEl!.nativeElement;
      const items = root.querySelectorAll('.anim-in');
      const bars = root.querySelectorAll('.bar-fill');

      if (items.length) {
        tl.from(items, { opacity: 0, y: 18, stagger: 0.08, duration: 0.42 });
      }
      tl.to(
        counter,
        {
          val: target,
          duration: 1.25,
          ease: 'power2.out',
          onUpdate: () => {
            this.displayedMinutes.set(Math.round(counter.val));
          },
        },
        0.15
      );
      if (bars.length) {
        tl.from(
          bars,
          { scaleY: 0, stagger: 0.06, duration: 0.55, ease: 'back.out(1.2)' },
          0.3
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
