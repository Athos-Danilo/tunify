import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Wrapped2026Response } from '../models/wrapped.models';
import { PlayerService } from './player.service';
import { WrappedService } from './wrapped.service';

export interface WrappedAudioTrackInfo {
  spotifyId: string;
  name: string;
  artistName: string;
  durationMs: number;
  source?: 'sdk' | 'preview';
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const PREVIEW_TARGET_VOLUME = 0.85;

@Injectable({
  providedIn: 'root',
})
export class WrappedAudioService {
  private playerService = inject(PlayerService);
  private wrappedService = inject(WrappedService);

  readonly currentTrack = signal<WrappedAudioTrackInfo | null>(null);
  readonly isPlaying = signal(false);
  readonly isMuted = signal(false);
  readonly unlocked = signal(false);

  private audioEl: HTMLAudioElement | null = null;
  private previewCache = new Map<string, string | null>();
  private inflightPreviews = new Map<string, Promise<string | null>>();

  private playToken = 0;
  private activeFadeTimer: number | null = null;
  private sdkPlayingByWrapped = false;
  private wasPlayingBeforeHold = false;
  private holdPaused = false;

  initSdkIfAvailable(): void {
    if (this.playerService.isReady() || typeof localStorage === 'undefined') return;
    try {
      const userRaw = localStorage.getItem('tunify_user_info');
      const parsed = userRaw ? JSON.parse(userRaw) : null;
      const token = parsed?.spotify_token || localStorage.getItem('spotify_token');
      if (token) {
        this.playerService.iniciarPlayer(token);
      }
    } catch {
      // Ignora erro de leitura do localStorage
    }
  }

  unlockAudio(): void {
    this.unlocked.set(true);
    void this.playerService.activateElement();

    const audio = this.ensureAudioElement();
    if (!audio) return;

    try {
      audio.muted = true;
      if (!audio.src) {
        audio.src = SILENT_WAV_DATA_URI;
      }
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (audio.src === SILENT_WAV_DATA_URI) {
              audio.pause();
            }
            audio.muted = this.isMuted();
          })
          .catch(() => {
            audio.muted = this.isMuted();
          });
      }
    } catch {
      audio.muted = this.isMuted();
    }
  }

  syncToSlide(slideIndex: number, data: Wrapped2026Response): void {
    if (!this.unlocked() || slideIndex <= 0) return;

    const track = this.resolveTrackForSlide(slideIndex, data);
    if (!track) return;

    this.preloadNextSlideTrack(slideIndex, data);

    const active = this.currentTrack();
    if (active && active.spotifyId === track.spotifyId && (this.isPlaying() || this.holdPaused)) {
      return;
    }

    void this.playTrack(track);
  }

  async playTrack(track: WrappedAudioTrackInfo): Promise<void> {
    const token = ++this.playToken;
    this.holdPaused = false;
    this.wasPlayingBeforeHold = false;
    this.clearFadeTimer();

    await this.fadeOutActive();
    if (token !== this.playToken) return;

    if (this.playerService.isReady()) {
      const positionMs =
        track.durationMs > 20000 ? Math.round(track.durationMs * 0.35) : 0;

      this.playerService.setVolumeTransient(0);
      const ok = await this.playerService.tocarFaixaUnica(
        `spotify:track:${track.spotifyId}`,
        positionMs
      );
      if (token !== this.playToken) return;

      if (ok) {
        this.pauseHtmlAudio();
        this.sdkPlayingByWrapped = true;
        this.currentTrack.set({ ...track, source: 'sdk' });
        this.isPlaying.set(true);
        const targetVol = this.isMuted() ? 0 : this.playerService.getSavedVolume();
        this.rampSdkVolume(0, targetVol, 350, token);
        return;
      }
    }

    await this.playPreviewFallback(track, token);
  }

  toggleMute(): void {
    const nextMuted = !this.isMuted();
    this.isMuted.set(nextMuted);

    if (this.audioEl) {
      this.audioEl.muted = nextMuted;
    }
    if (this.sdkPlayingByWrapped) {
      this.playerService.setVolumeTransient(
        nextMuted ? 0 : this.playerService.getSavedVolume()
      );
    }
  }

  pauseForHold(): void {
    if (this.holdPaused) return;
    this.holdPaused = true;
    this.wasPlayingBeforeHold = this.isPlaying();
    if (!this.wasPlayingBeforeHold) return;

    this.isPlaying.set(false);
    if (this.sdkPlayingByWrapped) {
      void this.playerService.pausePlayback();
    }
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
  }

  resumeFromHold(): void {
    if (!this.holdPaused) return;
    this.holdPaused = false;
    if (!this.wasPlayingBeforeHold || !this.unlocked()) return;
    this.wasPlayingBeforeHold = false;

    const active = this.currentTrack();
    if (active?.source === 'sdk' && this.sdkPlayingByWrapped) {
      void this.playerService.resumePlayback();
      this.isPlaying.set(true);
      return;
    }

    if (active?.source === 'preview' && this.audioEl && this.audioEl.src) {
      this.audioEl
        .play()
        .then(() => this.isPlaying.set(true))
        .catch(() => this.isPlaying.set(false));
    }
  }

  stopAndCleanup(): void {
    this.playToken++;
    this.clearFadeTimer();
    this.holdPaused = false;
    this.wasPlayingBeforeHold = false;

    if (this.sdkPlayingByWrapped) {
      void this.playerService.pausePlayback();
      this.playerService.setVolumeTransient(this.playerService.getSavedVolume());
      this.sdkPlayingByWrapped = false;
    }

    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }

    this.currentTrack.set(null);
    this.isPlaying.set(false);
    this.unlocked.set(false);
  }

  resolveTrackForSlide(slideIndex: number, data: Wrapped2026Response): WrappedAudioTrackInfo | null {
    const plan = data.soundtrack_plan;
    let targetId: string | null = null;

    switch (slideIndex) {
      case 1:
        targetId = plan.immersion_track_id;
        break;
      case 2:
      case 3:
        targetId = plan.eras_track_id;
        break;
      case 4:
      case 5:
        targetId = plan.top_artist_track_id;
        break;
      case 6:
      case 7:
        targetId = plan.top_track_id;
        break;
      case 8:
        targetId = plan.top_album_track_id;
        break;
      case 9:
      case 10:
        targetId = plan.finale_track_id;
        break;
      default:
        return null;
    }

    const catalog = this.buildTrackCatalog(data);
    if (targetId && catalog.has(targetId)) {
      return catalog.get(targetId)!;
    }
    const firstTrack = data.top_tracks[0];
    if (!firstTrack) return null;
    return {
      spotifyId: firstTrack.spotify_id,
      name: firstTrack.name,
      artistName: firstTrack.artist_name,
      durationMs: firstTrack.duration_ms,
    };
  }

  private buildTrackCatalog(data: Wrapped2026Response): Map<string, WrappedAudioTrackInfo> {
    const map = new Map<string, WrappedAudioTrackInfo>();
    for (const t of data.top_tracks) {
      map.set(t.spotify_id, {
        spotifyId: t.spotify_id,
        name: t.name,
        artistName: t.artist_name,
        durationMs: t.duration_ms,
      });
    }
    for (const era of data.eras) {
      const et = era.top_track;
      if (et && !map.has(et.spotify_id)) {
        map.set(et.spotify_id, {
          spotifyId: et.spotify_id,
          name: et.name,
          artistName: et.artist_name,
          durationMs: 200000,
        });
      }
    }
    const faithful = data.special_awards.faithful_track;
    if (faithful && !map.has(faithful.spotify_id)) {
      map.set(faithful.spotify_id, {
        spotifyId: faithful.spotify_id,
        name: faithful.name,
        artistName: faithful.artist_name,
        durationMs: 200000,
      });
    }
    const flash = data.special_awards.flash_obsession;
    if (flash && !map.has(flash.spotify_id)) {
      map.set(flash.spotify_id, {
        spotifyId: flash.spotify_id,
        name: flash.name,
        artistName: flash.artist_name,
        durationMs: 200000,
      });
    }
    return map;
  }

  private preloadNextSlideTrack(slideIndex: number, data: Wrapped2026Response): void {
    const current = this.resolveTrackForSlide(slideIndex, data);
    for (let nextIdx = slideIndex + 1; nextIdx <= 10; nextIdx++) {
      const candidate = this.resolveTrackForSlide(nextIdx, data);
      if (candidate && candidate.spotifyId !== current?.spotifyId) {
        void this.resolvePreviewUrl(candidate);
        break;
      }
    }
  }

  private async playPreviewFallback(track: WrappedAudioTrackInfo, token: number): Promise<void> {
    if (this.sdkPlayingByWrapped) {
      void this.playerService.pausePlayback();
      this.sdkPlayingByWrapped = false;
    }

    const previewUrl = await this.resolvePreviewUrl(track);
    if (token !== this.playToken) return;

    const audio = this.ensureAudioElement();
    if (!previewUrl || !audio) {
      this.currentTrack.set(null);
      this.isPlaying.set(false);
      return;
    }

    audio.loop = true;
    audio.muted = this.isMuted();
    audio.volume = 0;
    audio.src = previewUrl;

    try {
      await audio.play();
      if (token !== this.playToken) return;
      this.currentTrack.set({ ...track, source: 'preview' });
      this.isPlaying.set(true);
      this.rampAudioElementVolume(0, PREVIEW_TARGET_VOLUME, 360, token);
    } catch {
      if (token !== this.playToken) return;
      this.currentTrack.set({ ...track, source: 'preview' });
      this.isPlaying.set(false);
    }
  }

  private async resolvePreviewUrl(track: WrappedAudioTrackInfo): Promise<string | null> {
    const cacheKey = `${track.artistName.toLowerCase()}::${track.name.toLowerCase()}`;
    if (this.previewCache.has(cacheKey)) {
      return this.previewCache.get(cacheKey) ?? null;
    }
    const pending = this.inflightPreviews.get(cacheKey);
    if (pending) return pending;

    const req = firstValueFrom(
      this.wrappedService.obterPreviewAudio(track.artistName, track.name)
    )
      .then((res) => {
        const url = res.preview_url || null;
        this.previewCache.set(cacheKey, url);
        return url;
      })
      .catch(() => null)
      .finally(() => {
        this.inflightPreviews.delete(cacheKey);
      });

    this.inflightPreviews.set(cacheKey, req);
    return req;
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.crossOrigin = 'anonymous';
    }
    return this.audioEl;
  }

  private pauseHtmlAudio(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
  }

  private async fadeOutActive(): Promise<void> {
    if (!this.isPlaying()) return;
    const durationMs = 180;
    const steps = 6;
    const interval = durationMs / steps;

    if (this.sdkPlayingByWrapped) {
      const startVol = this.isMuted() ? 0 : this.playerService.getSavedVolume();
      for (let i = steps - 1; i >= 0; i--) {
        this.playerService.setVolumeTransient((startVol * i) / steps);
        await this.sleep(interval);
      }
      return;
    }

    if (this.audioEl && !this.audioEl.paused) {
      const startVol = this.audioEl.volume;
      for (let i = steps - 1; i >= 0; i--) {
        this.audioEl.volume = Math.max(0, (startVol * i) / steps);
        await this.sleep(interval);
      }
      this.audioEl.pause();
    }
  }

  private rampSdkVolume(from: number, to: number, durationMs: number, token: number): void {
    this.runRamp(durationMs, token, (ratio) => {
      const vol = from + (to - from) * ratio;
      this.playerService.setVolumeTransient(vol);
    });
  }

  private rampAudioElementVolume(from: number, to: number, durationMs: number, token: number): void {
    this.runRamp(durationMs, token, (ratio) => {
      if (this.audioEl) {
        this.audioEl.volume = Math.max(0, Math.min(1, from + (to - from) * ratio));
      }
    });
  }

  private runRamp(
    durationMs: number,
    token: number,
    onStep: (ratio: number) => void
  ): void {
    this.clearFadeTimer();
    const steps = 8;
    let current = 0;
    const stepMs = Math.max(16, Math.floor(durationMs / steps));
    this.activeFadeTimer = window.setInterval(() => {
      if (token !== this.playToken) {
        this.clearFadeTimer();
        return;
      }
      current++;
      onStep(Math.min(1, current / steps));
      if (current >= steps) {
        this.clearFadeTimer();
      }
    }, stepMs);
  }

  private clearFadeTimer(): void {
    if (this.activeFadeTimer !== null) {
      clearInterval(this.activeFadeTimer);
      this.activeFadeTimer = null;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
