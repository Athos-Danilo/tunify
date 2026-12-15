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
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ArrowRight, Check, HelpCircle, LucideAngularModule, X } from 'lucide-angular';
import { WrappedArtistQuiz } from '../../../core/models/wrapped.models';
import {
  SlideChoreography,
  criarCoreografiaSlide,
  dividirTextoSeguro,
  iniciaisNome,
  lancarConfete,
} from './slide-helpers';

@Component({
  selector: 'app-slide-artist-quiz',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  template: `
    <div #rootEl class="slide-quiz">
      <div class="quiz-pill anim-q">
        <lucide-icon [img]="icons.HelpCircle" [size]="14"></lucide-icon>
        <span>DESAFIO RÁPIDO</span>
      </div>

      <h2 #titleEl class="quiz-title">
        Duvido você acertar: quem foi seu Artista #1 em 2026?
      </h2>

      <div class="quiz-options" data-interactive="true">
        @for (opt of quiz.options; track opt.name) {
          <button
            type="button"
            class="quiz-option-card anim-q"
            [disabled]="selectedOption() !== null"
            [class.is-correct]="selectedOption() !== null && opt.name === quiz.correct_artist_name"
            [class.is-wrong]="selectedOption() === opt.name && opt.name !== quiz.correct_artist_name"
            [class.is-dimmed]="selectedOption() !== null && opt.name !== quiz.correct_artist_name && selectedOption() !== opt.name"
            (click)="escolher(opt.name)"
          >
            @if (opt.image_url) {
              <img [src]="opt.image_url" [alt]="opt.name" class="opt-avatar" />
            } @else {
              <span class="opt-avatar fallback">{{ iniciais(opt.name) }}</span>
            }
            <span class="opt-name">{{ opt.name }}</span>

            @if (selectedOption() !== null && opt.name === quiz.correct_artist_name) {
              <span class="opt-status ok"><lucide-icon [img]="icons.Check" [size]="16"></lucide-icon></span>
            } @else if (selectedOption() === opt.name && opt.name !== quiz.correct_artist_name) {
              <span class="opt-status err"><lucide-icon [img]="icons.X" [size]="16"></lucide-icon></span>
            }
          </button>
        }
      </div>

      @if (selectedOption() !== null) {
        <div class="quiz-feedback" data-interactive="true">
          <p class="feedback-text" [class.won]="acertou()">
            @if (acertou()) {
              Acertou em cheio! Você conhece seu próprio vício 🎯
            } @else {
              Quase lá! Quem dominou seu 2026 foi <strong>{{ quiz.correct_artist_name }}</strong> 👀
            }
          </p>
          <button type="button" class="reveal-btn" (click)="advance.emit()">
            <span>Ver revelação</span>
            <lucide-icon [img]="icons.ArrowRight" [size]="16"></lucide-icon>
          </button>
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
      .slide-quiz {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.9rem;
      }
      .quiz-pill {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.34rem 0.78rem;
        border-radius: 999px;
        background: rgba(245, 158, 11, 0.22);
        border: 1px solid rgba(251, 191, 36, 0.42);
        color: #fef3c7;
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.12em;
      }
      .quiz-title {
        margin: 0;
        font-family: var(--fonte-especial, 'MuseoModerno', sans-serif);
        font-size: clamp(1.38rem, 5vw, 1.82rem);
        line-height: 1.18;
      }
      .quiz-options {
        display: flex;
        flex-direction: column;
        gap: 0.58rem;
      }
      .quiz-option-card {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        width: 100%;
        padding: 0.7rem 0.9rem;
        border-radius: 18px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(12px);
        color: #ffffff;
        font-family: inherit;
        font-size: 0.96rem;
        font-weight: 700;
        text-align: left;
        cursor: pointer;
        transition: transform 0.18s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;

        &:hover:not(:disabled) {
          transform: translateY(-2px);
          background: rgba(255, 255, 255, 0.2);
          border-color: rgba(255, 255, 255, 0.45);
        }
        &.is-correct {
          background: rgba(29, 185, 84, 0.28);
          border-color: #4ade80;
        }
        &.is-wrong {
          background: rgba(244, 63, 94, 0.28);
          border-color: #fb7185;
        }
        &.is-dimmed {
          opacity: 0.45;
        }
      }
      .opt-avatar {
        width: 42px;
        height: 42px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 1px solid rgba(255, 255, 255, 0.32);

        &.fallback {
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #6366f1, #ec4899);
          font-size: 0.85rem;
        }
      }
      .opt-name {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .opt-status {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        flex-shrink: 0;

        &.ok {
          background: #1db954;
        }
        &.err {
          background: #f43f5e;
        }
      }
      .quiz-feedback {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        padding: 0.85rem 1rem;
        border-radius: 18px;
        background: rgba(7, 11, 21, 0.56);
        border: 1px solid rgba(255, 255, 255, 0.16);
      }
      .feedback-text {
        margin: 0;
        font-size: 0.88rem;
        line-height: 1.4;
        color: #fecdd3;

        &.won {
          color: #bbf7d0;
        }
      }
      .reveal-btn {
        align-self: flex-start;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0.65rem 1.15rem;
        border: 0;
        border-radius: 999px;
        background: #ffffff;
        color: #0b1120;
        font-family: inherit;
        font-size: 0.86rem;
        font-weight: 700;
        cursor: pointer;
      }
    `,
  ],
})
export class SlideArtistQuizComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) quiz!: WrappedArtistQuiz;
  @Input() paused = false;
  @Output() answered = new EventEmitter<{ selected: string; correct: boolean }>();
  @Output() advance = new EventEmitter<void>();

  @ViewChild('rootEl') rootEl?: ElementRef<HTMLElement>;
  @ViewChild('titleEl') titleEl?: ElementRef<HTMLElement>;

  readonly icons = { ArrowRight, Check, HelpCircle, X };
  readonly iniciais = iniciaisNome;
  readonly selectedOption = signal<string | null>(null);
  private choreo?: SlideChoreography;

  acertou(): boolean {
    const sel = this.selectedOption();
    return sel !== null && sel === this.quiz.correct_artist_name;
  }

  escolher(nome: string): void {
    if (this.selectedOption() !== null) return;
    this.selectedOption.set(nome);
    const correct = nome === this.quiz.correct_artist_name;
    if (correct) {
      lancarConfete(['#1db954', '#fde047', '#ffffff']);
    }
    this.answered.emit({ selected: nome, correct });
  }

  ngAfterViewInit(): void {
    this.choreo = criarCoreografiaSlide(this.rootEl?.nativeElement, (tl) => {
      const split = dividirTextoSeguro(this.titleEl?.nativeElement, { type: 'words' });
      const els = this.rootEl!.nativeElement.querySelectorAll('.anim-q');
      if (els.length) {
        tl.from(els[0], { opacity: 0, y: 14, duration: 0.35 });
      }
      if (split?.words?.length) {
        tl.from(split.words, { opacity: 0, y: 16, stagger: 0.04, duration: 0.4 }, '-=0.15');
      }
      if (els.length > 1) {
        tl.from(Array.from(els).slice(1), { opacity: 0, x: -16, stagger: 0.09, duration: 0.4 }, '-=0.2');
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
