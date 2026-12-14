import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import gsap from 'gsap';

const MESES_PT: Record<string, string> = {
  '01': 'Janeiro',
  '02': 'Fevereiro',
  '03': 'Março',
  '04': 'Abril',
  '05': 'Maio',
  '06': 'Junho',
  '07': 'Julho',
  '08': 'Agosto',
  '09': 'Setembro',
  '10': 'Outubro',
  '11': 'Novembro',
  '12': 'Dezembro',
};

@Component({
  selector: 'app-wrapped-teaser-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './wrapped-teaser-modal.component.html',
  styleUrl: './wrapped-teaser-modal.component.scss',
})
export class WrappedTeaserModalComponent implements AfterViewInit, OnDestroy {
  @Input() firstMonth: string | null = null;
  @Input() activeMonthsCount = 0;
  @Input() releaseLabel = 'Antes da virada do ano';
  @Input() modoEscuro = true;
  @Output() fecharModal = new EventEmitter<void>();

  @ViewChild('backdropEl') backdropEl?: ElementRef<HTMLElement>;
  @ViewChild('cardEl') cardEl?: ElementRef<HTMLElement>;
  @ViewChild('glowEl') glowEl?: ElementRef<HTMLElement>;

  private gsapCtx?: gsap.Context;
  private fechando = false;

  get nomeMesInicial(): string | null {
    if (!this.firstMonth) return null;
    const parts = this.firstMonth.split('-');
    if (parts.length !== 2) return null;
    return MESES_PT[parts[1]] ?? null;
  }

  get subtituloPersonalizado(): string {
    const mes = this.nomeMesInicial;
    if (mes) {
      return `Estamos reunindo suas músicas desde ${mes}...`;
    }
    return 'Estamos reunindo sua trilha sonora de 2026...';
  }

  ngAfterViewInit(): void {
    const backdrop = this.backdropEl?.nativeElement;
    const card = this.cardEl?.nativeElement;
    if (!backdrop || !card) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    this.gsapCtx = gsap.context(() => {
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });

      gsap.fromTo(
        card,
        { opacity: 0, y: 24, scale: 0.94 },
        { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: 'back.out(1.45)' }
      );

      const items = card.querySelectorAll('.teaser-anim');
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.36, stagger: 0.055, delay: 0.12, ease: 'power2.out' }
        );
      }

      if (this.glowEl?.nativeElement) {
        gsap.to(this.glowEl.nativeElement, {
          scale: 1.12,
          opacity: 0.85,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }
    }, card);
  }

  ngOnDestroy(): void {
    this.gsapCtx?.revert();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.fechar();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.fechar();
    }
  }

  fechar(): void {
    if (this.fechando) return;
    this.fechando = true;

    const backdrop = this.backdropEl?.nativeElement;
    const card = this.cardEl?.nativeElement;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!backdrop || !card || prefersReduced) {
      this.fecharModal.emit();
      return;
    }

    gsap.to(card, {
      opacity: 0,
      y: 14,
      scale: 0.96,
      duration: 0.2,
      ease: 'power2.in',
    });
    gsap.to(backdrop, {
      opacity: 0,
      duration: 0.2,
      ease: 'power2.in',
      onComplete: () => {
        this.fecharModal.emit();
      },
    });
  }
}
