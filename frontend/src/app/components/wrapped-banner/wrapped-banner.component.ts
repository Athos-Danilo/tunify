import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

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
  selector: 'app-wrapped-banner',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './wrapped-banner.component.html',
  styleUrl: './wrapped-banner.component.scss',
})
export class WrappedBannerComponent {
  @Input() firstMonth: string | null = null;
  @Input() activeMonthsCount = 0;
  @Input() modoEscuro = true;

  get subtituloDinamico(): string {
    if (this.firstMonth) {
      const mesCodigo = this.firstMonth.split('-')[1];
      const nomeMes = MESES_PT[mesCodigo];
      if (nomeMes && this.activeMonthsCount > 1) {
        return `Seus ${this.activeMonthsCount} meses de som desde ${nomeMes} viraram retrospectiva interativa.`;
      }
      if (nomeMes) {
        return `Seu capítulo de ${nomeMes} no Tunify já virou retrospectiva interativa.`;
      }
    }
    return 'Sua retrospectiva musical personalizada de 2026 já está no ar.';
  }
}
