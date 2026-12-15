import { Component, OnInit, inject, ChangeDetectorRef, ViewChild, ElementRef, AfterViewInit, HostListener, NgZone, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { SpotifyService } from '../../core/services/spotify.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { PlayerService } from '../../core/services/player.service';
import { AuthService } from '../../core/services/auth.service';
import { WrappedService, WrappedStatusResponse } from '../../core/services/wrapped.service';

import { HeaderComponent } from '../../components/header/header.component';
import { TopMusicasComponent } from '../../components/top-musicas/top-musicas.component';
import { MinutesListenedComponent } from '../../components/minutes-listened/minutes-listened.component';
import { CardPerfilComponent } from '../../components/card-perfil/card-perfil.component';
import { TopArtistasComponent } from '../../components/top-artistas/top-artistas.component';
import { PlayerContainerComponent } from '../../components/player-container/player-container.component';
import { SyncCardComponent } from '../../components/sync-card/sync-card.component';
import { WrappedTeaserModalComponent } from '../../components/wrapped-teaser-modal/wrapped-teaser-modal.component';
import { WrappedBannerComponent } from '../../components/wrapped-banner/wrapped-banner.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    HeaderComponent,
    TopMusicasComponent,
    MinutesListenedComponent,
    CardPerfilComponent,
    TopArtistasComponent,
    PlayerContainerComponent,
    SyncCardComponent,
    WrappedTeaserModalComponent,
    WrappedBannerComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('radarCanvas', { static: true }) radarCanvas!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private animationFrameId: number = 0;
  private particles: any[] = [];
  private orbs: any[] = [];
  private mouse = { x: -1000, y: -1000 };
  private zone = inject(NgZone);

  nomeUsuario: string | null = '';
  emailUsuario: string | null = '';

  minutosTotais: number = 0;
  variacaoMinutos: number = 0; // ✨ [NOVO] Variação percentual do mês passado
  ultimaMusica: any = null; 
  minutosOuvidosHoje: number = 0;

  // 🚨 Variável para guardar e limpar o nosso cronômetro da música
  private musicaTimeoutId: any;

  modoEscuro = true;
  wrappedStatus: WrappedStatusResponse | null = null;
  mostrarWrappedTeaser = false;

  dadosDemograficos: any = {
    carregando: true,
    foto_perfil: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
    tipo_conta: 'PREMIUM',
    total_playlists: 0,
    seguidores: 128,
    seguindo: 350
  };

  private router = inject(Router);
  private spotifyService = inject(SpotifyService);
  private dashboardService = inject(DashboardService);
  private cdr = inject(ChangeDetectorRef);
  private playerService = inject(PlayerService);
  private authService = inject(AuthService);
  private wrappedService = inject(WrappedService);

  ngOnInit() {
    // Carrega o tema do localStorage e sincroniza com o body
    const temaSalvo = localStorage.getItem('tunify_tema');
    if (temaSalvo === 'claro') {
      this.modoEscuro = false;
      document.body.classList.add('tema-claro');
    } else {
      this.modoEscuro = true;
      document.body.classList.remove('tema-claro');
    }

    // 1. Pega os dados do usuário da nossa gaveta nova do login!
    const userInfoString = localStorage.getItem('tunify_user_info');
    
    // 🚨 Tenta puxar a foto do cache imediatamente
    const fotoSalva = localStorage.getItem('tunify_foto_perfil');
    if (fotoSalva) {
      this.dadosDemograficos.foto_perfil = fotoSalva;
    }
    
    if (userInfoString) {
      const usuario = JSON.parse(userInfoString);
      // Se não tiver display_name, usa o nome ou o próprio email
      this.nomeUsuario = usuario.display_name || usuario.nome || usuario.email; 
      this.emailUsuario = usuario.email;

      // 3. LIGANDO A CAIXINHA DE SOM!
      const tokenSpotify = usuario.spotify_token || localStorage.getItem('spotify_token');
      
      if (tokenSpotify) {
        this.playerService.iniciarPlayer(tokenSpotify);

        this.monitorarMusicaAoVivo(tokenSpotify);

        // 🚨 [NOVO] O OUVIDO DO DASHBOARD
        // Se alguém clicar em "Pular" ou "Voltar" lá no componente do Player...
        this.playerService.faixaModificada$.subscribe(() => {
          console.log('🔄 Música alterada no Tunify! Recalculando o cronômetro...');
          // Ele chama a função novamente. 
          // Ela vai limpar o setTimeout antigo que tava perdido e criar um novo com a música certa!
          this.monitorarMusicaAoVivo(tokenSpotify); 
        });

      } else {
        console.warn('⚠️ [AVISO] Token do Spotify não encontrado. O Player não vai ligar.');
      }
    }

    // Só dispara as requisições se a gente conseguiu o e-mail
    if (this.emailUsuario) {
      this.spotifyService.buscarResumoPerfil(this.emailUsuario).subscribe({
        next: (resumoReal) => {
          this.nomeUsuario = resumoReal.dono_da_conta;
          this.dadosDemograficos = {
            carregando: false,
            foto_perfil: resumoReal.foto_perfil,
            tipo_conta: resumoReal.tipo_conta,
            total_playlists: resumoReal.total_playlists,
            seguidores: resumoReal.seguidores,
            seguindo: resumoReal.seguindo
          };
          // 🚨 [NOVO] Salvando a foto no localStorage para as outras telas usarem imediatamente!
          if (resumoReal.foto_perfil) {
            localStorage.setItem('tunify_foto_perfil', resumoReal.foto_perfil);
          }
          this.cdr.detectChanges();
        },
        error: (erro) => {
          console.error('[ERRO] Falha ao buscar perfil:', erro);
          this.dadosDemograficos.carregando = false;
          this.cdr.detectChanges();
        }
      });

      // Chamada 2: Minutos Ouvidos (Nosso Backend / PostgreSQL)
      this.dashboardService.obterMinutosOuvidos(this.emailUsuario).subscribe({
        next: (res) => {
          this.minutosTotais = res.total_minutos;
          this.variacaoMinutos = res.variacao_minutos || 0;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('[ERRO] Falha ao buscar minutos:', err);
        }
      });

      // Chamada 3: Resumo de Hoje para o Card de Perfil
      this.dashboardService.obterResumoHoje(this.emailUsuario).subscribe({
        next: (res) => {
          // 🚨 [AJUSTE] Pegamos APENAS os minutos do banco de dados agora. A música vem viva do Spotify!
          this.minutosOuvidosHoje = res.minutos_ouvidos_hoje;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('[ERRO] Falha ao buscar resumo de hoje:', err);
        }
      });
    }

    if (this.authService.temJwtValido()) {
      this.wrappedService.obterStatusWrapped2026().subscribe({
        next: (status) => {
          this.wrappedStatus = status;
          if (status.stage === 'TEASER' && !this.wrappedService.teaserFoiDispensadoRecentemente()) {
            this.mostrarWrappedTeaser = true;
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.warn('[AVISO] Falha ao consultar status do Wrapped 2026:', err);
        }
      });
    }
  }

  fecharWrappedTeaser() {
    this.wrappedService.registrarTeaserDispensado();
    this.mostrarWrappedTeaser = false;
    this.cdr.detectChanges();
  }

  alternarTema() {
    this.modoEscuro = !this.modoEscuro;
    localStorage.setItem('tunify_tema', this.modoEscuro ? 'escuro' : 'claro');
    if (this.modoEscuro) {
      document.body.classList.remove('tema-claro');
    } else {
      document.body.classList.add('tema-claro');
    }
  }

  fazerLogout() {
    localStorage.clear();
    this.dashboardService.limparCache();
    this.router.navigate(['/']);
  }

  /**
   * 🚨 A MÁGICA DO CRONÔMETRO INTELIGENTE!
   */
  monitorarMusicaAoVivo(token: string) {
    this.spotifyService.obterMusicaAtualOuUltima(token).subscribe({
      next: (musica) => {
        if (musica) {
          this.ultimaMusica = musica; 
          this.cdr.detectChanges();

          // Limpa qualquer cronômetro antigo para não encavalar
          if (this.musicaTimeoutId) {
            clearTimeout(this.musicaTimeoutId);
          }

          // Se a música está tocando, agenda a próxima checagem para o fim dela!
          if (musica.tocandoAgora && musica.duration_ms && musica.progress_ms) {
            const tempoRestanteMs = musica.duration_ms - musica.progress_ms;
            
            // Adicionamos 2000ms (2 segundos) de "gordura" para garantir que 
            // quando perguntarmos de novo, o Spotify já virou a faixa no sistema deles.
            const tempoParaProximaChecagem = tempoRestanteMs + 2000;

            this.musicaTimeoutId = setTimeout(() => {
              this.monitorarMusicaAoVivo(token); // Chama ela mesma quando a música acabar!
            }, tempoParaProximaChecagem);
          }
        }
      },
      error: (err) => console.error('[ERRO] Falha ao buscar música ao vivo no Spotify:', err)
    });
  }

  ngAfterViewInit() {
    if (typeof window !== 'undefined') {
      this.ctx = this.radarCanvas.nativeElement.getContext('2d')!;
      this.resizeCanvas();
      this.zone.runOutsideAngular(() => {
        this.animate();
      });
    }
  }

  ngOnDestroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }

    // 🚨 Desliga o radar de música
    if (this.musicaTimeoutId) {
      clearTimeout(this.musicaTimeoutId);
    }
  }

  @HostListener('window:resize')
  resizeCanvas() {
    if (typeof window === 'undefined') return;
    const canvas = this.radarCanvas.nativeElement;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    this.initParticles();
  }

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    this.mouse.x = event.clientX;
    this.mouse.y = event.clientY;
  }

  @HostListener('window:mouseleave')
  onMouseLeave() {
    this.mouse.x = -1000;
    this.mouse.y = -1000;
  }

  initParticles() {
    this.particles = [];
    this.orbs = [];
    const width = window.innerWidth;
    const height = window.innerHeight;

    const numParticles = Math.floor((width * height) / 12000);

    for (let i = 0; i < numParticles; i++) {
      const z = Math.random();
      this.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        z: z,
        vx: (Math.random() - 0.5) * 0.2,
        vy: -0.05 - Math.random() * 0.1,
        radius: (z * 1.5 + 0.5) * (Math.random() > 0.95 ? 2.5 : 1),
        opacity: z * 0.4 + 0.1,
        phase: Math.random() * Math.PI * 2
      });
    }

    this.orbs = [
      {
        baseX: width * 0.7, baseY: height * 0.3,
        r: Math.max(width, height) * 0.45,
        colorLight: '180, 210, 240',
        colorDark: '0, 123, 255',
        speedX: 0.00015, speedY: 0.0002, phaseX: 0, phaseY: 1
      },
      {
        baseX: width * 0.3, baseY: height * 0.7,
        r: Math.max(width, height) * 0.5,
        colorLight: '180, 230, 200',
        colorDark: '29, 185, 84',
        speedX: 0.0002, speedY: 0.00015, phaseX: 2, phaseY: 3
      },
      {
        baseX: width * 0.5, baseY: height * 0.5,
        r: Math.max(width, height) * 0.6,
        colorLight: '200, 205, 215',
        colorDark: '138, 43, 226',
        speedX: 0.0001, speedY: 0.0001, phaseX: 4, phaseY: 5
      }
    ];
  }

  animate = () => {
    const canvas = this.radarCanvas.nativeElement;
    const width = canvas.width;
    const height = canvas.height;

    this.ctx.clearRect(0, 0, width, height);

    const isLight = !this.modoEscuro;
    const time = Date.now();

    this.ctx.globalCompositeOperation = isLight ? 'multiply' : 'screen';

    const mouseX = this.mouse.x !== -1000 ? this.mouse.x : width / 2;
    const mouseY = this.mouse.y !== -1000 ? this.mouse.y : height / 2;
    const mouseOffsetX = (mouseX - width / 2) * 0.1;
    const mouseOffsetY = (mouseY - height / 2) * 0.1;

    for (const orb of this.orbs) {
      const x = orb.baseX + Math.sin(time * orb.speedX + orb.phaseX) * (width * 0.2) + mouseOffsetX * (orb.r / width);
      const y = orb.baseY + Math.cos(time * orb.speedY + orb.phaseY) * (height * 0.2) + mouseOffsetY * (orb.r / height);

      const grad = this.ctx.createRadialGradient(x, y, 0, x, y, orb.r);
      const color = isLight ? orb.colorLight : orb.colorDark;

      const baseOpacity = isLight ? 0.8 : 0.25;
      grad.addColorStop(0, `rgba(${color}, ${baseOpacity})`);
      grad.addColorStop(0.5, `rgba(${color}, ${baseOpacity * 0.6})`);
      grad.addColorStop(1, `rgba(${color}, 0)`);

      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      this.ctx.arc(x, y, orb.r, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.globalCompositeOperation = 'source-over';

    const parallaxX = (mouseX - width / 2) * -0.05;
    const parallaxY = (mouseY - height / 2) * -0.05;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      p.x += p.vx + Math.sin(time * 0.0005 + p.phase) * 0.1;
      p.y += p.vy;

      if (p.x < -100) p.x = width + 100;
      if (p.x > width + 100) p.x = -100;
      if (p.y < -100) p.y = height + 100;
      if (p.y > height + 100) p.y = -100;

      const drawX = p.x + parallaxX * p.z;
      const drawY = p.y + parallaxY * p.z;

      const twinkle = Math.sin(time * 0.0015 + p.phase) * 0.5 + 0.5;
      const currentOpacity = p.opacity * (0.4 + twinkle * 0.6);

      this.ctx.beginPath();
      this.ctx.arc(drawX, drawY, p.radius, 0, Math.PI * 2);

      if (isLight) {
        const lightAlpha = Math.min(1, currentOpacity * 1.5 + 0.3);
        this.ctx.fillStyle = `rgba(2, 133, 255, ${lightAlpha})`;
      } else {
        this.ctx.fillStyle = `rgba(255, 255, 255, ${currentOpacity})`;

        if (p.radius > 1.5) {
          this.ctx.shadowBlur = p.radius * 3;
          this.ctx.shadowColor = `rgba(255, 255, 255, ${currentOpacity})`;
        } else {
          this.ctx.shadowBlur = 0;
        }
      }
      this.ctx.fill();
    }

    this.ctx.shadowBlur = 0;
    this.animationFrameId = requestAnimationFrame(this.animate);
  }
}