import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WrappedService, WrappedStatusResponse } from './wrapped.service';
import { environment } from '../../../environments/environment';

describe('WrappedService', () => {
  let service: WrappedService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [WrappedService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WrappedService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('consulta GET /wrapped/2026/status no backend', () => {
    const mockResp: WrappedStatusResponse = {
      year: 2026,
      stage: 'TEASER',
      release_label: 'Antes da virada do ano',
      eligible: true,
      first_month: '2026-05',
      active_months_count: 8,
    };

    let received: WrappedStatusResponse | undefined;
    service.obterStatusWrapped2026().subscribe((res) => {
      received = res;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/wrapped/2026/status`);
    expect(req.request.method).toBe('GET');
    req.flush(mockResp);

    expect(received).toEqual(mockResp);
  });

  it('consulta /wrapped/2026, /wrapped/2026/top200 e /wrapped/preview-audio', () => {
    let wrappedCalled = false;
    service.obterWrapped2026().subscribe((res) => {
      wrappedCalled = res.year === 2026;
    });
    const reqWrapped = httpMock.expectOne(`${environment.apiUrl}/wrapped/2026`);
    expect(reqWrapped.request.method).toBe('GET');
    reqWrapped.flush({ year: 2026, eligible: true });
    expect(wrappedCalled).toBe(true);

    let top200Count = -1;
    service.obterTop200Anual().subscribe((res) => {
      top200Count = res.total_tracks;
    });
    const reqTop = httpMock.expectOne(`${environment.apiUrl}/wrapped/2026/top200`);
    expect(reqTop.request.method).toBe('GET');
    reqTop.flush({ year: 2026, total_tracks: 200, tracks: [] });
    expect(top200Count).toBe(200);

    let previewUrl: string | null = null;
    service.obterPreviewAudio('Daft Punk', 'Instant Crush').subscribe((res) => {
      previewUrl = res.preview_url;
    });
    const reqPrev = httpMock.expectOne(
      (r) =>
        r.url === `${environment.apiUrl}/wrapped/preview-audio` &&
        r.params.get('artist') === 'Daft Punk' &&
        r.params.get('track') === 'Instant Crush'
    );
    expect(reqPrev.request.method).toBe('GET');
    reqPrev.flush({
      artist: 'Daft Punk',
      track: 'Instant Crush',
      preview_url: 'https://cdn-preview.deezer.com/daft.mp3',
      source: 'deezer',
      cached: false,
    });
    expect(previewUrl).toBe('https://cdn-preview.deezer.com/daft.mp3');
  });

  it('controla cooldown de 3 dias para reexibição do teaser no localStorage', () => {
    const agora = 1_797_000_000_000;
    expect(service.teaserFoiDispensadoRecentemente(agora)).toBe(false);

    service.registrarTeaserDispensado(agora);
    expect(localStorage.getItem('tunify_wrapped_2026_teaser_dismissed_at')).toBe(String(agora));
    expect(service.teaserFoiDispensadoRecentemente(agora + 60_000)).toBe(true);

    const tresDiasMs = 3 * 24 * 60 * 60 * 1000;
    expect(service.teaserFoiDispensadoRecentemente(agora + tresDiasMs + 1)).toBe(false);
  });
});
