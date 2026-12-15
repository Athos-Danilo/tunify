import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { FastAverageColor } from 'fast-average-color';

type Rgb = [number, number, number];

interface FluidBlob {
  current: Rgb;
  target: Rgb;
  baseX: number;
  baseY: number;
  radiusRatio: number;
  speedX: number;
  speedY: number;
  phase: number;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [2, 133, 255];
}

function clampChannel(val: number): number {
  return Math.max(0, Math.min(255, Math.round(val)));
}

function derivePaletteFromRgb(base: Rgb): [Rgb, Rgb, Rgb, Rgb] {
  const [r, g, b] = base;
  const bright: Rgb = [
    clampChannel(r * 1.25 + 24),
    clampChannel(g * 1.25 + 24),
    clampChannel(b * 1.25 + 24),
  ];
  const warmShift: Rgb = [
    clampChannel(b * 0.65 + 48),
    clampChannel(r * 0.55 + 32),
    clampChannel(g * 0.75 + 64),
  ];
  const deep: Rgb = [
    clampChannel(r * 0.48),
    clampChannel(g * 0.48),
    clampChannel(b * 0.55 + 18),
  ];
  return [base, bright, warmShift, deep];
}

@Component({
  selector: 'app-wrapped-background-canvas',
  standalone: true,
  template: `<canvas #bgCanvas class="bg-fluid-canvas" aria-hidden="true"></canvas>`,
  styles: [
    `
      :host {
        position: absolute;
        inset: 0;
        display: block;
        overflow: hidden;
        pointer-events: none;
        z-index: 0;
      }
      .bg-fluid-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
})
export class WrappedBackgroundCanvasComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() imageUrl: string | null = null;
  @Input() fallbackPalette: [string, string, string] = ['#0285ff', '#1db954', '#7c3aed'];
  @Input() paused = false;

  @ViewChild('bgCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private zone = inject(NgZone);
  private fac = new FastAverageColor();
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private resizeObserver?: ResizeObserver;
  private activeExtractToken = 0;
  private elapsedSec = 0;
  private lastTimestamp = 0;
  private width = 0;
  private height = 0;

  private blobs: FluidBlob[] = [
    { current: [2, 133, 255], target: [2, 133, 255], baseX: 0.22, baseY: 0.22, radiusRatio: 0.72, speedX: 0.34, speedY: 0.28, phase: 0.2 },
    { current: [29, 185, 84], target: [29, 185, 84], baseX: 0.78, baseY: 0.34, radiusRatio: 0.68, speedX: 0.27, speedY: 0.39, phase: 1.9 },
    { current: [124, 58, 237], target: [124, 58, 237], baseX: 0.35, baseY: 0.78, radiusRatio: 0.78, speedX: 0.31, speedY: 0.24, phase: 3.5 },
    { current: [12, 32, 68], target: [12, 32, 68], baseX: 0.76, baseY: 0.82, radiusRatio: 0.64, speedX: 0.22, speedY: 0.33, phase: 5.1 },
  ];

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d');
    this.syncSize();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncSize());
      this.resizeObserver.observe(canvas);
    }

    this.atualizarPaleta();

    if (this.ctx) {
      this.zone.runOutsideAngular(() => {
        this.lastTimestamp = performance.now();
        const tick = (now: number) => {
          const dt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
          this.lastTimestamp = now;
          if (!this.paused) {
            this.elapsedSec += dt;
          }
          this.renderFrame();
          this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
      });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['imageUrl'] || changes['fallbackPalette']) {
      this.atualizarPaleta();
    }
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.fac.destroy();
  }

  private syncSize(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(1.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const nextW = Math.max(1, Math.floor((rect.width || 390) * dpr));
    const nextH = Math.max(1, Math.floor((rect.height || 693) * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    this.width = nextW;
    this.height = nextH;
  }

  private aplicarPaletteTargets(colors: [Rgb, Rgb, Rgb, Rgb]): void {
    for (let i = 0; i < this.blobs.length; i++) {
      this.blobs[i].target = colors[i];
    }
  }

  private aplicarFallbackPalette(): void {
    const c0 = hexToRgb(this.fallbackPalette[0]);
    const c1 = hexToRgb(this.fallbackPalette[1]);
    const c2 = hexToRgb(this.fallbackPalette[2]);
    const c3: Rgb = [
      clampChannel((c0[0] + c2[0]) * 0.35),
      clampChannel((c0[1] + c2[1]) * 0.35),
      clampChannel((c0[2] + c2[2]) * 0.45),
    ];
    this.aplicarPaletteTargets([c0, c1, c2, c3]);
  }

  private async atualizarPaleta(): Promise<void> {
    const token = ++this.activeExtractToken;
    this.aplicarFallbackPalette();

    if (!this.imageUrl) return;

    try {
      const color = await this.fac.getColorAsync(this.imageUrl, {
        crossOrigin: 'anonymous',
        algorithm: 'dominant',
      });
      if (token !== this.activeExtractToken) return;
      const [r, g, b] = color.value;
      this.aplicarPaletteTargets(derivePaletteFromRgb([r, g, b]));
    } catch {
      // Mantém a paleta de fallback se a imagem bloquear CORS ou falhar
    }
  }

  private renderFrame(): void {
    const ctx = this.ctx;
    if (!ctx || this.width <= 0 || this.height <= 0) return;

    ctx.fillStyle = '#070b15';
    ctx.fillRect(0, 0, this.width, this.height);

    const minDim = Math.min(this.width, this.height);
    const t = this.elapsedSec;
    const lerpSpeed = 0.05;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    for (const blob of this.blobs) {
      blob.current[0] += (blob.target[0] - blob.current[0]) * lerpSpeed;
      blob.current[1] += (blob.target[1] - blob.current[1]) * lerpSpeed;
      blob.current[2] += (blob.target[2] - blob.current[2]) * lerpSpeed;

      const x =
        (blob.baseX + Math.sin(t * blob.speedX + blob.phase) * 0.14) * this.width;
      const y =
        (blob.baseY + Math.cos(t * blob.speedY + blob.phase * 1.3) * 0.12) * this.height;
      const r = minDim * blob.radiusRatio;

      const rr = Math.round(blob.current[0]);
      const gg = Math.round(blob.current[1]);
      const bb = Math.round(blob.current[2]);

      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${rr}, ${gg}, ${bb}, 0.62)`);
      grad.addColorStop(0.5, `rgba(${rr}, ${gg}, ${bb}, 0.26)`);
      grad.addColorStop(1, `rgba(${rr}, ${gg}, ${bb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Vinheta suave para garantir contraste de leitura sobre cores claras
    const vignette = ctx.createLinearGradient(0, 0, 0, this.height);
    vignette.addColorStop(0, 'rgba(6, 10, 20, 0.42)');
    vignette.addColorStop(0.5, 'rgba(6, 10, 20, 0.22)');
    vignette.addColorStop(1, 'rgba(6, 10, 20, 0.56)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
