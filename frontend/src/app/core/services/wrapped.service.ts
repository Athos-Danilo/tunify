import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type WrappedStage = 'OFF' | 'TEASER' | 'LIVE';

export interface WrappedStatusResponse {
  year: number;
  stage: WrappedStage;
  release_label: string;
  eligible: boolean;
  first_month: string | null;
  active_months_count: number;
}

const TEASER_DISMISSED_KEY = 'tunify_wrapped_2026_teaser_dismissed_at';
const TEASER_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 dias

@Injectable({
  providedIn: 'root',
})
export class WrappedService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/wrapped`;

  obterStatusWrapped2026(): Observable<WrappedStatusResponse> {
    return this.http.get<WrappedStatusResponse>(`${this.apiUrl}/2026/status`);
  }

  teaserFoiDispensadoRecentemente(nowMs: number = Date.now()): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem(TEASER_DISMISSED_KEY);
      if (!raw) return false;
      const dismissedAt = Number(raw);
      if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return false;
      return nowMs - dismissedAt < TEASER_COOLDOWN_MS;
    } catch {
      return false;
    }
  }

  registrarTeaserDispensado(nowMs: number = Date.now()): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(TEASER_DISMISSED_KEY, String(nowMs));
    } catch {
      // Ignora erro de quota/acesso ao localStorage
    }
  }
}
