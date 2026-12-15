import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import confetti from 'canvas-confetti';

gsap.registerPlugin(SplitText);

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface SlideChoreography {
  ctx?: gsap.Context;
  setPaused: (paused: boolean) => void;
  revert: () => void;
}

export function criarCoreografiaSlide(
  scopeEl: HTMLElement | undefined,
  build: (tl: gsap.core.Timeline) => void
): SlideChoreography {
  if (!scopeEl || prefersReducedMotion()) {
    return {
      setPaused: () => {},
      revert: () => {},
    };
  }

  let tl: gsap.core.Timeline | undefined;
  const ctx = gsap.context(() => {
    tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    build(tl);
  }, scopeEl);

  return {
    ctx,
    setPaused: (paused: boolean) => {
      tl?.paused(paused);
    },
    revert: () => {
      ctx.revert();
    },
  };
}

export function dividirTextoSeguro(
  target: Element | null | undefined,
  vars: SplitText.Vars = { type: 'words,chars' }
): SplitText | null {
  if (!target || prefersReducedMotion()) return null;
  try {
    return new SplitText(target, vars);
  } catch {
    return null;
  }
}

export function lancarConfete(
  colors: string[] = ['#0285ff', '#1db954', '#a855f7', '#ffffff'],
  overrides: confetti.Options = {}
): void {
  if (prefersReducedMotion() || typeof document === 'undefined') return;
  try {
    void confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.62 },
      colors,
      disableForReducedMotion: true,
      ...overrides,
    });
  } catch {
    // Ignora caso canvas não esteja disponível em ambiente headless
  }
}

export function iniciaisNome(nome: string | null | undefined): string {
  if (!nome) return 'T';
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'T';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}
