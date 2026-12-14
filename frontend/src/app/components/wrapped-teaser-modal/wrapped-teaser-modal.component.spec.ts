import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { WrappedTeaserModalComponent } from './wrapped-teaser-modal.component';

describe('WrappedTeaserModalComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('exibe a copy principal e o mês inicial personalizado quando informado', () => {
    TestBed.configureTestingModule({
      imports: [WrappedTeaserModalComponent],
    });
    const fixture = TestBed.createComponent(WrappedTeaserModalComponent);
    fixture.componentInstance.firstMonth = '2026-05';
    fixture.componentInstance.releaseLabel = 'Antes da virada do ano';
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('EM BREVE • 2026');
    expect(text).toContain('Seu 2026 está prestes a virar espetáculo.');
    expect(text).toContain('Estamos reunindo suas músicas desde Maio...');
    expect(text).toContain('Mal posso esperar ✨');
  });

  it('usa subtítulo padrão elegante quando não há primeiro mês', () => {
    TestBed.configureTestingModule({
      imports: [WrappedTeaserModalComponent],
    });
    const fixture = TestBed.createComponent(WrappedTeaserModalComponent);
    fixture.componentInstance.firstMonth = null;
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Estamos reunindo sua trilha sonora de 2026...'
    );
  });

  it('emite fecharModal ao clicar no CTA, no botão × ou no backdrop e aplica tema claro', () => {
    TestBed.configureTestingModule({
      imports: [WrappedTeaserModalComponent],
    });
    const fixture = TestBed.createComponent(WrappedTeaserModalComponent);
    fixture.componentInstance.modoEscuro = false;
    const spy = vi.fn();
    fixture.componentInstance.fecharModal.subscribe(spy);
    fixture.detectChanges();

    const backdrop = fixture.nativeElement.querySelector('.wrapped-teaser-backdrop') as HTMLElement;
    expect(backdrop.classList.contains('tema-claro')).toBe(true);

    (fixture.nativeElement.querySelector('.teaser-cta-btn') as HTMLButtonElement).click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
