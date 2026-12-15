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
import gsap from 'gsap';
import { LucideAngularModule, Play, Sparkles } from 'lucide-angular';
import { WrappedJourney, WrappedUserInfo } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  dividirTextoSeguro,
  iniciaisNome,
} from './slide-helpers';

@Component({
  selector: 'app-slide-intro',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-intro">
      <div class="intro-orb-ring" aria-hidden="true"></div>

      <div class="intro-badge anim-up">
        <lucide-icon [img]="icons.Sparkles" [size]="14"></lucide-icon>
        <span>{{ journey.period_badge }} • RETROSPECTIVA</span>
      </div>

      <h1 #headlineEl class="intro-headline">
        Tunify<br /><span>Wrapped 2026</span>
      </h1>

      <div class="intro-user-pill anim-up">
        @if (user.foto_perfil) {
          <img [src]="user.foto_perfil" [alt]="user.display_name" class="user-avatar" />
        } @else {
          <span class="user-avatar fallback">{{ iniciais(user.display_name) }}</span>
        }
        <p>Olá, <strong>{{ user.display_name }}</strong>. Seu ano em som está pronto.</p>
      </div>

      <button type="button" class="intro-cta anim-up" (click)="start.emit()">
        <span>Começar</span>
        <lucide-icon [img]="icons.Play" [size]="18"></lucide-icon>
      </button>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex: 1;
        min-height: 0;
      }
      .slide-intro {
        position: relative;
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: flex-start;
        gap: 1.15rem;
      }
      .intro-orb-ring {
        position: absolute;
        right: -50px;
        top: 6%;
        width: 210px;
        height: 210px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: radial-gradient(circle, rgba(2, 133, 255, 0.25), rgba(29, 185, 84, 0.12), transparent 72%);
        pointer-events: none;
      }
      .intro-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.4rem 0.9rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.22);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: #dbeafe;
      }
      .intro-headline {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(2.35rem, 8.5vw, 3.1rem);
        font-weight: 700;
        line-height: 1.04;
        letter-spacing: -0.02em;
        color: #ffffff;

        span {
          background: linear-gradient(90deg, #7dd3fc 0%, #4ade80 60%, #e879f9 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
      }
      .intro-user-pill {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.55rem 0.95rem 0.55rem 0.55rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(12px);
        max-width: 100%;

        p {
          margin: 0;
          font-size: 0.9rem;
          color: rgba(255, 255, 255, 0.88);
          line-height: 1.3;
        }
      }
      .user-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 2px solid rgba(255, 255, 255, 0.35);

        &.fallback {
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #0285ff, #1db954);
          font-weight: 700;
          font-size: 0.82rem;
        }
      }
      .intro-cta {
        margin-top: 0.4rem;
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        padding: 0.95rem 1.7rem;
        border: 0;
        border-radius: 999px;
        background: linear-gradient(120deg, #0285ff, #1db954);
        color: #ffffff;
        font-family: inherit;
        font-size: 1rem;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 14px 34px rgba(2, 133, 255, 0.38);
        transition: transform 0.2s ease, filter 0.2s ease;

        &:hover {
          transform: translateY(-2px) scale(1.02);
          filter: brightness(1.08);
        }
      }
    `,
  ],
})
export class SlideIntroComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) user!: WrappedUserInfo;
  @Input({ required: true }) journey!: WrappedJourney;
  @Input() paused = false;
  @Output() start = new EventEmitter<void>();

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;
  @ViewChild('headlineEl') headlineEl?: ElementRef<HTMLElement>;

  readonly icons = { Play, Sparkles };
  readonly iniciais = iniciaisNome;
  private choreo?: SlideChoreography;

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const split = dividirTextoSeguro(this.headlineEl?.nativeElement, { type: 'words' });
      const ups = this.rootEl!.nativeElement.querySelectorAll('.anim-up');
      const ring = this.rootEl!.nativeElement.querySelector('.intro-orb-ring');

      if (ups.length) {
        tl.from(ups[0], { opacity: 0, y: 18, duration: 0.45 });
      }
      if (split?.words?.length) {
        tl.from(split.words, { opacity: 0, y: 26, stagger: 0.08, duration: 0.5 }, '-=0.2');
      }
      if (ups.length > 1) {
        tl.from(Array.from(ups).slice(1), { opacity: 0, y: 18, stagger: 0.1, duration: 0.45 }, '-=0.25');
      }
      if (ring) {
        gsap.to(ring, {
          rotation: 360,
          duration: 18,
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
