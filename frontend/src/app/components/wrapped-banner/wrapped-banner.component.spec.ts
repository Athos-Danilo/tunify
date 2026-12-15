import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { WrappedBannerComponent } from './wrapped-banner.component';

describe('WrappedBannerComponent', () => {
  it('renderiza banner LIVE com subtítulo dinâmico e link para /wrapped/2026', () => {
    TestBed.configureTestingModule({
      imports: [WrappedBannerComponent],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(WrappedBannerComponent);
    fixture.componentInstance.firstMonth = '2026-05';
    fixture.componentInstance.activeMonthsCount = 8;
    fixture.componentInstance.modoEscuro = false;
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('NOVIDADE • 2026');
    expect(el.textContent).toContain('8 meses de som desde Maio');
    const link = el.querySelector('a.banner-cta-btn') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/wrapped/2026');
    expect(el.querySelector('.wrapped-portal-banner')?.classList.contains('tema-claro')).toBe(true);
  });
});
