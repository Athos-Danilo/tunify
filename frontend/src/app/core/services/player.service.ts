import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs'; // 🚨 [NOVO] Importamos o Subject (O Mensageiro)

// Isso diz pro TypeScript: "Confia em mim, essa variável vai existir"
declare var Spotify: any;
declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady: () => void;
  }
}

@Injectable({
  providedIn: 'root'
})
export class PlayerService {
  private player: any;
  private deviceId: string = '';
  private scriptInjected = false;

  // 1. GUARDANDO O TOKEN: Precisamos dele para falar com a API da Repetição
  private accessToken: string = ''; 

  // O "Rádio" que transmite os dados da música atual para o HTML
  private playerStateSubject = new BehaviorSubject<any>(null);
  playerState$ = this.playerStateSubject.asObservable();

  // 🚨 [NOVO] O MENSAGEIRO: Vai gritar pro Dashboard sempre que a faixa pular
  public faixaModificada$ = new Subject<void>();

  constructor() { }

  iniciarPlayer(token: string) {
    // 2. SALVANDO O TOKEN assim que o player é iniciado
    this.accessToken = token;
    if (this.player || this.scriptInjected || typeof document === 'undefined') {
      return;
    }
    this.scriptInjected = true;

    console.log('[INFO] Iniciando a construção da Caixinha de Som do Tunify...');

    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.async = true;
    document.body.appendChild(script);

    window.onSpotifyWebPlaybackSDKReady = () => {
      console.log('[SUCESSO] SDK do Spotify carregado! Montando o Player...');

      const volumeSalvo = typeof localStorage !== 'undefined' ? localStorage.getItem('tunify-volume') : null;
      const volumeInicial = volumeSalvo !== null ? Number(volumeSalvo) : 1.0;

      this.player = new Spotify.Player({
        name: 'Tunify Web Player 📻',
        getOAuthToken: (cb: (token: string) => void) => { cb(token); },
        volume: volumeInicial 
      });

      this.player.addListener('ready', ({ device_id }: { device_id: string }) => {
        console.log('✅ [PRONTO] O Tunify Player está online! ID do Dispositivo:', device_id);
        this.deviceId = device_id;
      });

      this.player.addListener('not_ready', ({ device_id }: { device_id: string }) => {
        console.warn('❌ [OFFLINE] O dispositivo desconectou. ID:', device_id);
        if (this.deviceId === device_id) {
          this.deviceId = '';
        }
      });

      this.player.addListener('initialization_error', ({ message }: any) => { console.error('Erro:', message); });
      this.player.addListener('authentication_error', ({ message }: any) => { console.error('Erro Token:', message); });
      this.player.addListener('account_error', ({ message }: any) => { console.error('Erro Conta:', message); });

      // O MAIS IMPORTANTE: Avisa o nosso Componente que a música mudou!
      this.player.addListener('player_state_changed', (state: any) => {
        if (!state) return;
        this.playerStateSubject.next(state); // <--- Transmite a fofoca da música pro Angular
        
        // 🚨 [NOVO] O BÔNUS! Avisa o Dashboard que o estado do player mudou (alguém pulou, pausou, etc)
        // Como o SDK detecta mudanças até do celular, o Dashboard vai se atualizar magicamente!
        this.faixaModificada$.next();
      });

      this.player.connect().then((success: boolean) => {
        if (success) {
          console.log('[LIGADO] Conectado com sucesso ao Spotify!');
        }
      });
    };
  }

  // ==========================================
  // 🎮 OS CONTROLES (Os pedais do nosso carro)
  // ==========================================
  togglePlay() {
    if (this.player) this.player.togglePlay();
  }

  nextTrack() {
    if (this.player) {
      this.player.nextTrack();
      // 🚨 [NOVO] Grito manual caso o evento demore
      setTimeout(() => this.faixaModificada$.next(), 500);
    }
  }

  previousTrack() {
    if (this.player) {
      this.player.previousTrack();
      // 🚨 [NOVO] Grito manual caso o evento demore
      setTimeout(() => this.faixaModificada$.next(), 500);
    }
  }

  // O pedal de avançar/voltar a música na barra!
  seek(positionMs: number) {
    if (this.player) {
      // Manda a ordem pro SDK do Spotify
      this.player.seek(positionMs).then(() => {
        console.log(`[TUNIFY] Pulou para o milissegundo: ${positionMs}`);
      });
    }
  }

  setVolume(volumePercent: number) {
    const vol = volumePercent / 100;
    if (this.player) {
      this.player.setVolume(vol).then(() => {
        console.log(`[TUNIFY] Volume alterado para: ${vol}`);
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('tunify-volume', vol.toString());
        }
      });
    } else {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('tunify-volume', vol.toString());
      }
    }
  }

  isReady(): boolean {
    return Boolean(this.player && this.deviceId && this.accessToken);
  }

  async activateElement(): Promise<void> {
    if (this.player && typeof this.player.activateElement === 'function') {
      try {
        await this.player.activateElement();
      } catch (err) {
        console.warn('[TUNIFY] Falha ao ativar elemento do Spotify SDK:', err);
      }
    }
  }

  async pausePlayback(): Promise<void> {
    if (this.player && typeof this.player.pause === 'function') {
      try {
        await this.player.pause();
      } catch {
        // Ignora erro se não houver reprodução ativa
      }
    }
  }

  async resumePlayback(): Promise<void> {
    if (this.player && typeof this.player.resume === 'function') {
      try {
        await this.player.resume();
      } catch {
        // Ignora erro de retomada
      }
    }
  }

  getSavedVolume(): number {
    if (typeof localStorage === 'undefined') return 1.0;
    const raw = localStorage.getItem('tunify-volume');
    const parsed = raw !== null ? Number(raw) : 1.0;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 1.0;
  }

  setVolumeTransient(volume0to1: number): void {
    const clamped = Math.max(0, Math.min(1, volume0to1));
    if (this.player && typeof this.player.setVolume === 'function') {
      this.player.setVolume(clamped).catch(() => {});
    }
  }

  // 🚨 [NOVO METODO] Dispara a Fila inteira com base no clique
  tocarFila(uris: string[], offsetIndex: number = 0, positionMs?: number): Promise<boolean> {
    if (!this.accessToken || !this.deviceId || uris.length === 0) {
      return Promise.resolve(false);
    }

    const body: Record<string, unknown> = {
      uris,
      offset: { position: offsetIndex }
    };
    if (typeof positionMs === 'number' && positionMs > 0) {
      body['position_ms'] = Math.floor(positionMs);
    }

    return fetch(`https://api.spotify.com/v1/me/player/play?device_id=${this.deviceId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(response => {
      if (response.ok || response.status === 204) {
        console.log(`[TUNIFY] Tocando fila a partir da faixa ${offsetIndex + 1}!`);
        setTimeout(() => this.faixaModificada$.next(), 500);
        return true;
      }
      return false;
    }).catch(err => {
      console.error('[TUNIFY] Erro ao tocar fila:', err);
      return false;
    });
  }

  tocarFaixaUnica(uri: string, positionMs?: number): Promise<boolean> {
    return this.tocarFila([uri], 0, positionMs);
  }

  // 3. O COMUNICADOR DA REPETIÇÃO: Chama a API direto
  setRepeatMode(state: 'off' | 'context' | 'track') {
    if (!this.accessToken) return;
    
    // Fazemos um PUT na API Web oficial do Spotify passando o estado desejado e o ID do nosso Tunify
    fetch(`https://api.spotify.com/v1/me/player/repeat?state=${state}&device_id=${this.deviceId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    }).then(response => {
      // O Spotify geralmente responde com 204 (No Content) quando dá certo
      if (response.ok || response.status === 204) {
        console.log(`[TUNIFY] Repetição alterada com sucesso para: ${state}`);
      } else {
        console.warn(`[TUNIFY] A API retornou status ${response.status} ao tentar mudar a repetição.`);
      }
    }).catch(err => console.error('[TUNIFY] Erro ao tentar mudar repetição:', err));
  }

  // NOVA FUNÇÃO: Busca a letra na nossa PRÓPRIA API EM GO!
  async buscarLetra(musica: string, artista: string): Promise<string | null> {
    try {
      // Limpando os nomes para a URL (tirando o "- Remix" e pegando só o primeiro artista)
      const trackClean = encodeURIComponent(musica.split('-')[0].trim());
      const artistClean = encodeURIComponent(artista.split(',')[0].trim());

      // 🔗 Bate na porta 8080 onde o Go está rodando!
      const url = `http://localhost:8080/lyrics?artist=${artistClean}&track=${trackClean}`;

      const response = await fetch(url);
      
      if (response.ok) {
        const data = await response.json();
        // A nossa API devolve a letra dentro da propriedade "lyrics"
        return data.lyrics || null; 
      }
      return null;
    } catch (err) {
      console.error('[TUNIFY] Erro ao buscar letra na nossa API em Go:', err);
      return null;
    }
  }

  // Busca a Fila completa direto dos servidores do Spotify
  async getQueue() {
    if (!this.accessToken) return null;
    try {
      const response = await fetch('https://api.spotify.com/v1/me/player/queue', {
        headers: { 'Authorization': `Bearer ${this.accessToken}` }
      });
      if (response.ok) {
        return await response.json();
      }
    } catch (err) {
      console.error('[TUNIFY] Erro ao buscar a fila:', err);
    }
    return null;
  }
}