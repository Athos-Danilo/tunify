import { Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { concatMap, firstValueFrom, from, lastValueFrom, tap } from 'rxjs';
import { Wrapped2026Response } from '../models/wrapped.models';
import { SpotifyService } from './spotify.service';
import { WrappedService } from './wrapped.service';
import { lancarConfete } from '../../pages/wrapped-2026/slides/slide-helpers';

export type PlaylistCreationStatus = 'idle' | 'creating' | 'success' | 'error';

const SPOTIFY_BATCH_LIMIT = 100;
const SPOTIFY_COVER_MAX_BYTES = 240 * 1024; // Margem segura abaixo do teto oficial de 256KB

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

@Injectable({
  providedIn: 'root',
})
export class WrappedPlaylistService {
  private wrappedService = inject(WrappedService);
  private spotifyService = inject(SpotifyService);

  readonly status = signal<PlaylistCreationStatus>('idle');
  readonly progressMessage = signal('');
  readonly playlistUrl = signal<string | null>(null);
  readonly totalTracksAdded = signal(0);
  readonly errorMessage = signal<string | null>(null);
  readonly needsReconnect = signal(false);

  reset(): void {
    this.status.set('idle');
    this.progressMessage.set('');
    this.playlistUrl.set(null);
    this.totalTracksAdded.set(0);
    this.errorMessage.set(null);
    this.needsReconnect.set(false);
  }

  async criarPlaylistTop200(wrappedData: Wrapped2026Response): Promise<void> {
    if (this.status() === 'creating') return;

    this.status.set('creating');
    this.errorMessage.set(null);
    this.needsReconnect.set(false);
    this.playlistUrl.set(null);
    this.totalTracksAdded.set(0);

    const token = this.obterSpotifyToken();
    if (!token) {
      this.status.set('error');
      this.needsReconnect.set(true);
      this.errorMessage.set('Sessão do Spotify não encontrada. Reconecte para criar sua playlist.');
      return;
    }

    try {
      this.progressMessage.set('Buscando seu Top 200 de 2026...');
      const top200 = await firstValueFrom(this.wrappedService.obterTop200Anual());
      const uris = top200.tracks.map((t) => t.uri).filter(Boolean);

      if (uris.length === 0) {
        this.status.set('error');
        this.errorMessage.set('Ainda não encontramos faixas suficientes em 2026 para montar a playlist.');
        return;
      }

      this.progressMessage.set('Criando playlist...');
      const perfil = await firstValueFrom(this.spotifyService.obterPerfilSpotify(token));
      const playlist = await firstValueFrom(
        this.spotifyService.criarPlaylist(
          perfil.id,
          token,
          top200.playlist_suggested_name,
          top200.playlist_suggested_description
        )
      );

      const playlistId: string = playlist.id;
      const externalUrl: string | null = playlist.external_urls?.spotify ?? null;

      // Envio sequencial em lotes de até 100 faixas preservando #1 -> #200
      const batches = chunkArray(uris, SPOTIFY_BATCH_LIMIT);
      let processed = 0;

      await lastValueFrom(
        from(batches).pipe(
          concatMap((batch) => {
            const start = processed + 1;
            const end = processed + batch.length;
            this.progressMessage.set(`Adicionando músicas ${start}–${end}...`);
            return this.spotifyService.adicionarMusicasPlaylist(playlistId, token, batch).pipe(
              tap(() => {
                processed += batch.length;
              })
            );
          })
        )
      );

      // Gera capa 640x640 JPEG Base64 (<256KB) sem bloquear o sucesso caso o upload falhe
      this.progressMessage.set('Aplicando capa exclusiva...');
      try {
        const capaBase64 = await this.gerarCapaPlaylistBase64(wrappedData);
        if (capaBase64) {
          await firstValueFrom(
            this.spotifyService.uploadCapaPlaylist(playlistId, token, capaBase64)
          );
        }
      } catch (errCapa) {
        console.warn('[WRAPPED] Capa personalizada falhou, mas as músicas foram salvas:', errCapa);
      }

      this.totalTracksAdded.set(uris.length);
      this.playlistUrl.set(externalUrl);
      this.progressMessage.set(`Playlist com ${uris.length} músicas criada!`);
      this.status.set('success');
      lancarConfete(['#1db954', '#0285ff', '#fde047', '#ffffff'], { particleCount: 70 });
    } catch (err) {
      this.status.set('error');
      if (err instanceof HttpErrorResponse && err.status === 401) {
        this.needsReconnect.set(true);
        this.errorMessage.set('Seu token do Spotify expirou. Reconecte sua conta para salvar a playlist.');
      } else {
        this.errorMessage.set('Não foi possível criar a playlist no Spotify agora. Tente novamente.');
      }
    }
  }

  async gerarCapaPlaylistBase64(data: Wrapped2026Response): Promise<string | null> {
    if (typeof document === 'undefined') return null;

    const coverImg = await this.loadCoverSafe(data.top_tracks[0]?.album_cover_url ?? null);
    for (const useCover of coverImg ? [true, false] : [false]) {
      const canvas = this.desenharCapaPlaylist(data, useCover ? coverImg : null);
      if (!canvas) return null;
      try {
        for (const quality of [0.84, 0.68, 0.52]) {
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1] || '';
          if (base64.length * 0.75 <= SPOTIFY_COVER_MAX_BYTES) {
            return base64;
          }
        }
      } catch {
        // Re-desenha sem imagem externa se o canvas ficar tainted por CORS
      }
    }
    return null;
  }

  private desenharCapaPlaylist(
    data: Wrapped2026Response,
    coverImg: HTMLImageElement | null
  ): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bgGrad = ctx.createLinearGradient(0, 0, 640, 640);
    bgGrad.addColorStop(0, '#091a33');
    bgGrad.addColorStop(0.55, '#071f20');
    bgGrad.addColorStop(1, '#120b29');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 640, 640);

    const g1 = ctx.createRadialGradient(130, 120, 0, 130, 120, 320);
    g1.addColorStop(0, 'rgba(29, 185, 84, 0.55)');
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 640, 640);

    const g2 = ctx.createRadialGradient(540, 520, 0, 540, 520, 340);
    g2.addColorStop(0, 'rgba(2, 133, 255, 0.55)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 640, 640);

    if (coverImg) {
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.drawImage(coverImg, 280, 60, 300, 300);
      ctx.restore();
    }

    ctx.fillStyle = '#4ade80';
    ctx.font = '700 22px Urbanist, sans-serif';
    ctx.fillText('TUNIFY WRAPPED 2026', 44, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 92px Urbanist, sans-serif';
    ctx.fillText('TOP 200', 44, 340);

    ctx.fillStyle = '#dbf1ff';
    ctx.font = '600 30px Urbanist, sans-serif';
    const userLabel = (data.user.display_name || 'Tunify').slice(0, 24);
    ctx.fillText(`${userLabel} • ${data.journey.period_badge}`, 44, 400);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '600 22px Urbanist, sans-serif';
    ctx.fillText('Da #1 à #200 no seu ritmo', 44, 576);

    return canvas;
  }

  private obterSpotifyToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const userRaw = localStorage.getItem('tunify_user_info');
      const parsed = userRaw ? JSON.parse(userRaw) : null;
      return parsed?.spotify_token || localStorage.getItem('spotify_token') || null;
    } catch {
      return localStorage.getItem('spotify_token');
    }
  }

  private loadCoverSafe(url: string | null): Promise<HTMLImageElement | null> {
    if (!url || typeof Image === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 3000);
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
}
