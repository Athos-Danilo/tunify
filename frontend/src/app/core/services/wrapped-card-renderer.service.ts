import { Injectable } from '@angular/core';
import { FastAverageColor } from 'fast-average-color';
import { Wrapped2026Response } from '../models/wrapped.models';

export type WrappedCardThemeId =
  | 'tunify_neon'
  | 'cover_palette'
  | 'obsidian_minimal'
  | 'acid_pop';

export interface WrappedCardThemeOption {
  id: WrappedCardThemeId;
  label: string;
  swatch: [string, string];
}

export const WRAPPED_CARD_THEMES: WrappedCardThemeOption[] = [
  { id: 'tunify_neon', label: 'Tunify Neon', swatch: ['#1db954', '#0285ff'] },
  { id: 'cover_palette', label: 'Capa #1', swatch: ['#38bdf8', '#a855f7'] },
  { id: 'obsidian_minimal', label: 'Obsidian', swatch: ['#334155', '#0f172a'] },
  { id: 'acid_pop', label: 'Acid Pop', swatch: ['#ec4899', '#f59e0b'] },
];

interface ThemeColors {
  bgTop: string;
  bgBottom: string;
  glow1: string;
  glow2: string;
  accent: string;
  accentSecondary: string;
  surface: string;
  surfaceBorder: string;
  textPrimary: string;
  textMuted: string;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;

@Injectable({
  providedIn: 'root',
})
export class WrappedCardRendererService {
  async renderCardBlob(
    data: Wrapped2026Response,
    themeId: WrappedCardThemeId
  ): Promise<Blob> {
    const canvas = await this.renderToCanvas(data, themeId, true);
    try {
      return await this.canvasToPngBlob(canvas);
    } catch {
      // Fallback caso alguma imagem externa cause tainted canvas
      const safeCanvas = await this.renderToCanvas(data, themeId, false);
      return await this.canvasToPngBlob(safeCanvas);
    }
  }

  async renderCardDataUrl(
    data: Wrapped2026Response,
    themeId: WrappedCardThemeId
  ): Promise<string> {
    const canvas = await this.renderToCanvas(data, themeId, true);
    try {
      return canvas.toDataURL('image/png');
    } catch {
      const safeCanvas = await this.renderToCanvas(data, themeId, false);
      return safeCanvas.toDataURL('image/png');
    }
  }

  downloadCard(blob: Blob, filename = 'tunify-wrapped-2026.png'): void {
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async shareCard(
    blob: Blob,
    data: Wrapped2026Response
  ): Promise<'shared' | 'downloaded'> {
    const file = new File([blob], 'tunify-wrapped-2026.png', { type: 'image/png' });
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { canShare?: (d: ShareData) => boolean }) : null;

    if (nav && typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
      try {
        await nav.share({
          files: [file],
          title: 'Meu Tunify Wrapped 2026',
          text: `${data.immersion.total_minutes.toLocaleString('pt-BR')} minutos de música em 2026 no Tunify!`,
        });
        return 'shared';
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return 'shared';
        }
      }
    }

    this.downloadCard(blob);
    return 'downloaded';
  }

  private async renderToCanvas(
    data: Wrapped2026Response,
    themeId: WrappedCardThemeId,
    loadExternalImages: boolean
  ): Promise<HTMLCanvasElement> {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    const topTrack = data.top_tracks[0] ?? null;
    const [coverImg, avatarImg] = loadExternalImages
      ? await Promise.all([
          this.loadCorsImage(topTrack?.album_cover_url ?? null),
          this.loadCorsImage(data.user.foto_perfil ?? null),
        ])
      : [null, null];

    const palette = await this.resolveThemePalette(themeId, coverImg);

    // 1. Fundo principal + orbes de brilho
    const bgGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    bgGrad.addColorStop(0, palette.bgTop);
    bgGrad.addColorStop(1, palette.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    this.drawRadialGlow(ctx, 220, 320, 620, palette.glow1);
    this.drawRadialGlow(ctx, 880, 1420, 680, palette.glow2);

    // Moldura editorial sutil
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 3;
    this.roundRect(ctx, 36, 36, CARD_WIDTH - 72, CARD_HEIGHT - 72, 48);
    ctx.stroke();

    // 2. Cabeçalho: Avatar + Nome + Badge de período
    this.drawHeader(ctx, data, avatarImg, palette);

    // 3. Destaque central: Capa da Música #1 + Título
    this.drawTopTrackHero(ctx, data, coverImg, palette);

    // 4. Duas colunas: Top 5 Artistas & Top 5 Músicas
    this.drawTopFiveColumns(ctx, data, palette);

    // 5. Cards inferiores: Minutos Totais + Arquétipo
    this.drawBottomHighlights(ctx, data, palette);

    // 6. Assinatura tunify.app
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 28px Urbanist, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('tunify.app  •  TUNIFY WRAPPED 2026', CARD_WIDTH / 2, 1842);
    ctx.textAlign = 'left';

    return canvas;
  }

  private drawHeader(
    ctx: CanvasRenderingContext2D,
    data: Wrapped2026Response,
    avatarImg: HTMLImageElement | null,
    palette: ThemeColors
  ): void {
    const cx = 138;
    const cy = 148;
    const radius = 52;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    if (avatarImg) {
      ctx.drawImage(avatarImg, cx - radius, cy - radius, radius * 2, radius * 2);
    } else {
      const avGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      avGrad.addColorStop(0, palette.accent);
      avGrad.addColorStop(1, palette.accentSecondary);
      ctx.fillStyle = avGrad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px Urbanist, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const initial = (data.user.display_name || 'T').trim().charAt(0).toUpperCase();
      ctx.fillText(initial, cx, cy + 2);
    }
    ctx.restore();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 42px Urbanist, sans-serif';
    ctx.fillText(this.truncateText(ctx, data.user.display_name, 460), 214, 142);

    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 26px Urbanist, sans-serif';
    ctx.fillText('Minha Retrospectiva Musical', 214, 182);

    // Badge 2026 • MAI -> DEZ no canto direito
    const badgeText = `2026 • ${data.journey.period_badge}`;
    ctx.font = '700 24px Urbanist, sans-serif';
    const textW = ctx.measureText(badgeText).width;
    const pillW = Math.min(340, textW + 48);
    const pillX = CARD_WIDTH - 86 - pillW;
    const pillY = 116;

    ctx.fillStyle = palette.surface;
    this.roundRect(ctx, pillX, pillY, pillW, 58, 29);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.textPrimary;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, pillX + pillW / 2, pillY + 37);
    ctx.textAlign = 'left';
  }

  private drawTopTrackHero(
    ctx: CanvasRenderingContext2D,
    data: Wrapped2026Response,
    coverImg: HTMLImageElement | null,
    palette: ThemeColors
  ): void {
    const topTrack = data.top_tracks[0];
    const boxX = 86;
    const boxY = 248;
    const boxW = CARD_WIDTH - 172;
    const boxH = 560;

    ctx.fillStyle = palette.surface;
    this.roundRect(ctx, boxX, boxY, boxW, boxH, 40);
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    const coverSize = 370;
    const coverX = (CARD_WIDTH - coverSize) / 2;
    const coverY = boxY + 44;

    ctx.save();
    this.roundRect(ctx, coverX, coverY, coverSize, coverSize, 34);
    ctx.clip();
    if (coverImg) {
      ctx.drawImage(coverImg, coverX, coverY, coverSize, coverSize);
    } else {
      const cGrad = ctx.createLinearGradient(coverX, coverY, coverX + coverSize, coverY + coverSize);
      cGrad.addColorStop(0, palette.accent);
      cGrad.addColorStop(1, palette.accentSecondary);
      ctx.fillStyle = cGrad;
      ctx.fillRect(coverX, coverY, coverSize, coverSize);

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = '700 120px Urbanist, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', coverX + coverSize / 2, coverY + coverSize / 2);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.accent;
    ctx.font = '700 22px Urbanist, sans-serif';
    ctx.fillText('MÚSICA #1 DO ANO', CARD_WIDTH / 2, coverY + coverSize + 48);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 40px Urbanist, sans-serif';
    ctx.fillText(
      this.truncateText(ctx, topTrack?.name || 'Seu som #1', boxW - 80),
      CARD_WIDTH / 2,
      coverY + coverSize + 96
    );

    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 28px Urbanist, sans-serif';
    const sub = topTrack
      ? `${topTrack.artist_name} • ${topTrack.total_plays} plays`
      : 'Tunify 2026';
    ctx.fillText(this.truncateText(ctx, sub, boxW - 80), CARD_WIDTH / 2, coverY + coverSize + 136);
    ctx.textAlign = 'left';
  }

  private drawTopFiveColumns(
    ctx: CanvasRenderingContext2D,
    data: Wrapped2026Response,
    palette: ThemeColors
  ): void {
    const startY = 846;
    const colW = 438;
    const colH = 600;
    const leftX = 86;
    const rightX = leftX + colW + 32;

    this.drawListPanel(
      ctx,
      leftX,
      startY,
      colW,
      colH,
      'TOP 5 ARTISTAS',
      data.top_artists.slice(0, 5).map((a) => `${a.rank}. ${a.name}`),
      palette
    );

    this.drawListPanel(
      ctx,
      rightX,
      startY,
      colW,
      colH,
      'TOP 5 MÚSICAS',
      data.top_tracks.slice(0, 5).map((t) => `${t.rank}. ${t.name}`),
      palette
    );
  }

  private drawListPanel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    title: string,
    items: string[],
    palette: ThemeColors
  ): void {
    ctx.fillStyle = palette.surface;
    this.roundRect(ctx, x, y, w, h, 34);
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = '700 24px Urbanist, sans-serif';
    ctx.fillText(title, x + 34, y + 60);

    let rowY = y + 132;
    const stepY = 92;
    const list = items.length > 0 ? items : ['Sem registros ainda'];

    for (let i = 0; i < Math.min(5, list.length); i++) {
      ctx.fillStyle = i === 0 ? palette.textPrimary : palette.textMuted;
      ctx.font = i === 0 ? '700 31px Urbanist, sans-serif' : '600 28px Urbanist, sans-serif';
      ctx.fillText(this.truncateText(ctx, list[i], w - 68), x + 34, rowY);

      if (i < 4) {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 34, rowY + 32);
        ctx.lineTo(x + w - 34, rowY + 32);
        ctx.stroke();
      }
      rowY += stepY;
    }
  }

  private drawBottomHighlights(
    ctx: CanvasRenderingContext2D,
    data: Wrapped2026Response,
    palette: ThemeColors
  ): void {
    const y = 1484;
    const w = 438;
    const h = 250;
    const leftX = 86;
    const rightX = leftX + w + 32;

    // Bloco Minutos Totais
    ctx.fillStyle = palette.surface;
    this.roundRect(ctx, leftX, y, w, h, 34);
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = '700 22px Urbanist, sans-serif';
    ctx.fillText('MINUTOS OUVINTES', leftX + 34, y + 58);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 66px Urbanist, sans-serif';
    ctx.fillText(
      data.immersion.total_minutes.toLocaleString('pt-BR'),
      leftX + 34,
      y + 144
    );

    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 26px Urbanist, sans-serif';
    ctx.fillText(
      `${data.immersion.total_hours}h • ${data.immersion.equivalent_days} dias`,
      leftX + 34,
      y + 198
    );

    // Bloco Arquétipo
    ctx.fillStyle = palette.surface;
    this.roundRect(ctx, rightX, y, w, h, 34);
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.accentSecondary;
    ctx.font = '700 22px Urbanist, sans-serif';
    ctx.fillText('ARQUÉTIPO TUNIFY', rightX + 34, y + 58);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = '700 38px Urbanist, sans-serif';
    ctx.fillText(
      this.truncateText(ctx, data.archetype.title, w - 68),
      rightX + 34,
      y + 132
    );

    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 24px Urbanist, sans-serif';
    const highlight = data.archetype.highlights[0] || 'Tunify 2026';
    ctx.fillText(this.truncateText(ctx, highlight, w - 68), rightX + 34, y + 194);
  }

  private async resolveThemePalette(
    themeId: WrappedCardThemeId,
    coverImg: HTMLImageElement | null
  ): Promise<ThemeColors> {
    if (themeId === 'cover_palette' && coverImg) {
      const fac = new FastAverageColor();
      try {
        const res = fac.getColor(coverImg, { algorithm: 'dominant' });
        const [r, g, b] = res.value;
        const dark1 = `rgb(${Math.round(r * 0.24)}, ${Math.round(g * 0.24)}, ${Math.round(b * 0.28)})`;
        const dark2 = `rgb(${Math.round(r * 0.12)}, ${Math.round(g * 0.14)}, ${Math.round(b * 0.2)})`;
        return {
          bgTop: dark1,
          bgBottom: dark2,
          glow1: `rgba(${r}, ${g}, ${b}, 0.55)`,
          glow2: `rgba(${Math.min(255, b + 50)}, ${Math.min(255, r + 40)}, ${Math.min(255, g + 60)}, 0.42)`,
          accent: `rgb(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)})`,
          accentSecondary: '#7dd3fc',
          surface: 'rgba(10, 14, 24, 0.58)',
          surfaceBorder: 'rgba(255, 255, 255, 0.2)',
          textPrimary: '#ffffff',
          textMuted: 'rgba(255, 255, 255, 0.78)',
        };
      } catch {
        // Fallback elegante se CORS ou FastAverageColor falhar
      } finally {
        fac.destroy();
      }
    }

    switch (themeId) {
      case 'obsidian_minimal':
        return {
          bgTop: '#14171f',
          bgBottom: '#090b10',
          glow1: 'rgba(148, 163, 184, 0.2)',
          glow2: 'rgba(71, 85, 105, 0.22)',
          accent: '#f8fafc',
          accentSecondary: '#cbd5e1',
          surface: 'rgba(255, 255, 255, 0.05)',
          surfaceBorder: 'rgba(255, 255, 255, 0.16)',
          textPrimary: '#ffffff',
          textMuted: 'rgba(226, 232, 240, 0.72)',
        };
      case 'acid_pop':
        return {
          bgTop: '#230b2e',
          bgBottom: '#0d091c',
          glow1: 'rgba(236, 72, 153, 0.5)',
          glow2: 'rgba(245, 158, 11, 0.42)',
          accent: '#f472b6',
          accentSecondary: '#fbbf24',
          surface: 'rgba(22, 12, 38, 0.62)',
          surfaceBorder: 'rgba(244, 114, 182, 0.34)',
          textPrimary: '#ffffff',
          textMuted: 'rgba(253, 230, 255, 0.78)',
        };
      case 'cover_palette':
      case 'tunify_neon':
      default:
        return {
          bgTop: '#071527',
          bgBottom: '#050914',
          glow1: 'rgba(29, 185, 84, 0.44)',
          glow2: 'rgba(2, 133, 255, 0.42)',
          accent: '#4ade80',
          accentSecondary: '#38bdf8',
          surface: 'rgba(11, 19, 36, 0.68)',
          surfaceBorder: 'rgba(74, 222, 128, 0.28)',
          textPrimary: '#ffffff',
          textMuted: 'rgba(219, 241, 255, 0.78)',
        };
    }
  }

  private drawRadialGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    color: string
  ): void {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private truncateText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  }

  private loadCorsImage(url: string | null): Promise<HTMLImageElement | null> {
    if (!url || typeof Image === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 4000);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    });
  }

  private canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (typeof canvas.toBlob !== 'function') {
        reject(new Error('Canvas toBlob não suportado'));
        return;
      }
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Falha ao gerar PNG do Canvas'));
        }
      }, 'image/png');
    });
  }
}
