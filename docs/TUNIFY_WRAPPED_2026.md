# Tunify Wrapped 2026 — Documento de Desenvolvimento Orientado por Fases

> **Status:** Planejamento Aprovado — Pronto para Execução Fase a Fase  
> **Produto:** Tunify  
> **Feature:** Tunify Wrapped 2026 (Retrospectiva Anual Interativa)  
> **Formato:** Stories Interativos Mobile-First (`9:16`) com experiência responsiva Cinema no Desktop  

---

## 1. Visão Geral e Objetivos

O **Tunify Wrapped 2026** é a retrospectiva musical anual personalizada de cada usuário do Tunify, construída inteiramente sobre o histórico real capturado pelos robôs do sistema ao longo de 2026.

### Pilares da Experiência
1. **Narrativa Personalizada e Honesta:** Como o Tunify começou a registrar usuários a partir de abril/maio de 2026 (e usuários mais novos podem ter entrado em meses posteriores), o Wrapped detecta automaticamente o **mês de entrada de cada usuário** e constrói uma narrativa sob medida (sem exibir meses vazios).
2. **Estética e Motion de Alto Padrão:** Tipografia cinética (`GSAP` + `SplitText`), fundos fluidos dinâmicos que assumem as cores das capas (`fast-average-color` + Canvas 2D), capas 3D, confetes temáticos (`canvas-confetti`) e ícones vetoriais modernos (`lucide-angular`).
3. **Trilha Sonora Real Durante os Stories:** Músicas do próprio histórico do usuário tocam em sintonia com cada slide (com estratégia híbrida: **Spotify Web Playback SDK** + **fallback de prévia MP3 30s** para garantir som também no iPhone/Safari e em contas Spotify Free).
4. **Entrega de Valor Real no Final:**
   * **Card Compartilhável `1080×1920` (9:16)** para Instagram Stories / WhatsApp com **4 temas selecionáveis**.
   * **Criação da Playlist "Tunify Wrapped 2026 — Top 200"** direto na conta do Spotify do usuário, ordenada rigorosamente da música **#1 até a #200** e com **capa exclusiva gerada em Canvas**.
5. **Estratégia de Lançamento em 2 Estágios (`TEASER` → `LIVE`):**
   * **Estágio `TEASER` (imediato):** Pop-up compacta e animada no Dashboard avisando que o *Tunify Wrapped 2026* chega antes do final do ano.
   * **Estágio `LIVE` (lançamento):** Desliga a pop-up teaser e ativa um **Banner Portal** chamativo no Dashboard + libera a rota `/wrapped/2026`.

---

## 2. Raio-X dos Dados Reais no Banco (Verificação Técnica)

| Tabela (`PostgreSQL`) | Como funciona hoje | Como será usada no Wrapped 2026 |
| :--- | :--- | :--- |
| **`top_two_hundred`** | Tabela única (filtrada por `user_id` e `mes_referencia`). Todo dia 1º o `agregador_mensal` **adiciona** um snapshot mensal de até 200 músicas **sem apagar meses anteriores**. Não compara nem soma meses automaticamente. | Agregamos `SUM(play_count)` por `spotify_track_id` em todos os meses de `2026-%` (+ mês atual em `monthly_history`) para gerar o **Top 200 anual ordenado**, além de calcular **Eras Mês a Mês**, **Fiel Escudeira**, **Surto Relâmpago** e **Top Álbuns**. |
| **`minutes_listened`** | Fechamento mensal com `total_minutes` e `total_unique_artists`. | Calcula **Minutos Totais**, **Mês de Ouro**, **Primeiro Mês Ativo** e **Total de Meses Ativos**. |
| **`monthly_top_artists`** | Top 15 artistas de cada mês fechado em minutos (`minutes_listened`, `rank_position`). | Calcula **Top 5 Artistas do Ano**, **% de Domínio**, **Índice de Lealdade** e **Eras de Artistas**. |
| **`monthly_history`** | Tabela "quente" do mês atual (limpa no dia 1º pelo agregador). | Somada em tempo real aos meses fechados caso o mês atual (ex: `2026-12`) ainda não tenha sido consolidado em `minutes_listened`/`top_two_hundred` (com proteção contra contagem dupla!). |
| **`tracks_cache`** | Metadados das faixas: `name`, `artist_name`, `album_name`, `album_cover_url`, `duration_ms`. | Hidrata nomes, capas, duração (para horas ouvidas por música) e **agrupamento por álbum**. |
| **`artists_cache`** | Foto oficial HD do artista obtida via Genius API (`profile_image_url`). | Fornece retratos em alta definição para o Artista #1 e Top 5 Artistas (com fallback para capa de álbum). |

---

## 3. Arquitetura Geral

```mermaid
flowchart LR
    subgraph DB["PostgreSQL (Neon)"]
        ML["minutes_listened"]
        T200["top_two_hundred"]
        MTA["monthly_top_artists"]
        MH["monthly_history (mês atual)"]
        TC["tracks_cache + artists_cache"]
    end

    subgraph BE["Backend (FastAPI)"]
        WS["wrapped_service.py"]
        WE["endpoints/wrapped.py (JWT)"]
        PA["preview_audio_service.py (Fallback 30s)"]
    end

    subgraph FE["Frontend (Angular 21)"]
        DASH["Dashboard: Teaser Modal / Launch Banner"]
        SHELL["Wrapped Stories Shell (9:16 + Cinema Desktop)"]
        GSAP["GSAP + SplitText + Confetti + Mesh Canvas"]
        AUDIO["WrappedAudioService (SDK + HTML5 Audio)"]
        CARD["Canvas Card 1080x1920 (4 Temas)"]
        PL["Spotify Top 200 (2 Lotes x 100 + Capa)"]
    end

    DB --> WS --> WE
    WE --> DASH
    WE --> SHELL
    PA --> AUDIO
    SHELL --> GSAP
    SHELL --> AUDIO
    SHELL --> CARD
    SHELL --> PL
```

---

## 4. Narrativa Dinâmica & Roteiro dos 11 Slides

### 4.1. Narrativa de Início Dinâmico (Abril/Maio ou Mês de Entrada)
Em vez de assumir janeiro para todos, o backend retorna `first_month` (ex: `"2026-05"` ou `"2026-08"`), `last_month` (`"2026-12"`) e `active_months_count`.

* **Selo editorial no topo do Slide 1:** `CAPÍTULO 2026 • MAI → DEZ` (dinâmico por usuário).
* **Variações de copy por tempo de casa:**
  * **6+ meses ativos:** *"Sua história no Tunify começou em **Maio**. Em **8 meses**, você transformou 2026 em trilha sonora."*
  * **2 a 5 meses ativos:** *"Você chegou em **Agosto**, mas chegou fazendo barulho — **5 meses** intensos de música sem pausa."*
  * **1 mês ativo (usuário recém-chegado):** *"Sua jornada no Tunify acabou de começar em **Dezembro** — e esse primeiro capítulo já diz muito sobre você."* *(Adapta automaticamente os slides, pulando prêmios que exigem múltiplos meses).*

### 4.2. Arquétipos Tunify (Regras Objetivas)
Calculados no `wrapped_service.py` a partir dos indicadores reais do usuário:
1. **Monogâmico Musical:** Top 1 artista representa `>= 28%` do tempo total ouvido no Top 15.
2. **Viciado em Replay:** Top 1 música tem `>= 45` plays (ou representa `>= 6%` de todos os plays somados do Top 200).
3. **Camaleão de Fases:** Em `>= 60%` dos meses ativos, o Artista #1 do mês mudou em relação ao mês anterior.
4. **Explorador Infinito:** Média de artistas únicos por mês `>= 60` (ou alta razão `artistas_unicos / horas_ouvidas`).
5. **Maratonista Sonoro:** Média mensal `>= 3.000` minutos ouvidos (~100 min/dia).
6. **Curador Equilibrado:** Fallback elegante para perfis balanceados entre descoberta e fidelidade.

### 4.3. Mapa Completo dos 11 Slides

| # | Slide | Conteúdo & Métricas | Trilha Sonora | Destaque de Motion / Interação |
| :-: | :--- | :--- | :--- | :--- |
| **0** | **Capa / Portal** | Logo Tunify + `WRAPPED 2026` + Nome do usuário + Botão **"Começar ▶"** | *(Destrava áudio ao clicar)* | Mesh gradient pulsante + entrada cinética GSAP; botão ativa o motor de áudio. |
| **1** | **Sua Imersão** | Badge `MAI → DEZ`, copy dinâmica de início, **Minutos Totais** (contador animado), equivalência divertida (*dias seguidos / voos SP→Tóquio*), **Mês de Ouro** + mini-gráfico de barras mensais. | Música **#3** do ano | Contador numérico GSAP (`innerText` snap) + barras crescendo com stagger. |
| **2** | **Suas Eras de 2026** | Linha do tempo visual **mês a mês** (apenas os meses ativos do usuário) exibindo capa, Artista #1 e Música #1 de cada mês. | Música do **Mês de Ouro** | Cards deslizando em cascata; tocar em um mês destaca a era daquele mês. |
| **3** | **Quiz Interativo** | *"Duvido você acertar: quem foi seu Artista #1 em 2026?"* com **3 opções reais embaralhadas** (Top 3 artistas). | Base ambiente (mantém faixa) | Timer pausa até a resposta; feedback imediato (confete se acertou / provocação divertida se errou) → avança para revelação. |
| **4** | **Revelação: Artista #1** | Foto oficial HD (Genius), minutos totais, `%` de domínio, **Índice de Lealdade** (*"X meses no seu Top 15"*). | Música mais ouvida do **Artista #1** | Reveal dramático com zoom de retrato + paleta de cor da foto + `canvas-confetti`. |
| **5** | **Top 5 Artistas** | Ranking #1 ao #5 com fotos circulares, minutos acumulados e barras proporcionais. | Continua música do Artista #1 | Entrada escalonada do #5 ao #1 com barras animadas via GSAP. |
| **6** | **Revelação: Música #1** | Capa do álbum com tilt/glow 3D, nome da faixa, artista, **total de plays**, **horas ouvindo só ela** e meses no ranking. | **Música #1** (pulando pro refrão!) | Explode exatamente na virada do slide + cor dominante da capa + confete. |
| **7** | **Top 5 Músicas + Prêmios Especiais** | Lista Top 5 + dois cards destaque (quando `active_months >= 2`): **A Fiel Escudeira** (presente em mais meses) e **O Surto Relâmpago** (maior pico em um único mês). | Continua **Música #1** (ou troca ao tocar nos prêmios) | Flip/reveal dos dois badges especiais com ícones `lucide`. |
| **8** | **Top Álbuns de 2026** | Vitrine em estilo vinil/capa dos **Top 3 Álbuns** mais ouvidos no ano (agrupando `top_two_hundred` por `album_name`), com total de plays e faixas ouvidas do álbum. | Faixa #1 do **Álbum #1** | Animação de disco saindo da capa de vinil + parallax suave. |
| **9** | **Seu Arquétipo Tunify** | Revelação do perfil musical (ex: *Camaleão de Fases*, *Monogâmico Musical*) com badge ilustrado, frase personalizada e 3 estatísticas-chave que justificam o título. | Música **#2** do ano | Cartão holográfico com brilho reativo e texto `SplitText`. |
| **10** | **Grand Finale: Card + Top 200** | Preview do **Card Compartilhável 9:16** com **seletor de 4 temas**, botões **Baixar PNG / Compartilhar** e CTA principal: **"Criar Playlist Top 200 no Spotify"** (com progresso em 2 lotes + capa exclusiva). | Continua **Música #2** (ou **#1**) | Troca instantânea de tema + confete de celebração ao finalizar criação da playlist. |

---

## 5. Contrato de API (Backend `/api/v1/wrapped`)

Todas as rotas do Wrapped utilizarão autenticação JWT via `Depends(obter_usuario_atual)` (mesmo padrão moderno do `sync.py`).

### 5.1. `GET /api/v1/wrapped/2026/status`
Leve e rápido — chamado ao abrir o Dashboard para decidir entre exibir o **Pop-up Teaser**, o **Banner de Lançamento** ou nada.
```json
{
  "year": 2026,
  "stage": "TEASER",
  "release_label": "Antes da virada do ano",
  "eligible": true,
  "first_month": "2026-05",
  "active_months_count": 8
}
```
* Valores de `stage`: `"OFF"` | `"TEASER"` | `"LIVE"` (controlado por variável de ambiente `WRAPPED_2026_STAGE` em `app/core/config.py`).

### 5.2. `GET /api/v1/wrapped/2026`
Retorna o pacote completo consolidado para os 11 slides:
```json
{
  "year": 2026,
  "user": {
    "display_name": "Athos",
    "foto_perfil": "https://..."
  },
  "journey": {
    "first_month": "2026-05",
    "last_month": "2026-12",
    "active_months_count": 8,
    "period_badge": "MAI → DEZ",
    "intro_headline": "Sua história no Tunify começou em Maio...",
    "is_newcomer": false
  },
  "immersion": {
    "total_minutes": 18420,
    "total_hours": 307,
    "equivalent_days": 12.8,
    "fun_comparison": "equivalente a 12 voos diretos de São Paulo a Tóquio",
    "total_unique_artists_avg": 54,
    "peak_month": { "mes": "2026-08", "label": "Agosto", "minutes": 3210 },
    "monthly_series": [
      { "mes": "2026-05", "label": "Mai", "minutes": 1950, "unique_artists": 42 }
    ]
  },
  "eras": [
    {
      "mes": "2026-05",
      "label": "Maio",
      "top_artist": { "name": "...", "image_url": "...", "minutes": 420 },
      "top_track": { "spotify_id": "...", "name": "...", "artist_name": "...", "album_cover_url": "...", "plays": 38 }
    }
  ],
  "artist_quiz": {
    "options": [
      { "name": "Artista A", "image_url": "..." },
      { "name": "Artista B", "image_url": "..." },
      { "name": "Artista C", "image_url": "..." }
    ],
    "correct_artist_name": "Artista A"
  },
  "top_artists": [
    {
      "rank": 1,
      "name": "Artista A",
      "image_url": "https://...",
      "total_minutes": 2840,
      "dominance_pct": 24.5,
      "months_in_top15": 7,
      "signature_track_id": "spotify_track_id_mais_ouvida_desse_artista"
    }
  ],
  "top_tracks": [
    {
      "rank": 1,
      "spotify_id": "...",
      "uri": "spotify:track:...",
      "name": "Música X",
      "artist_name": "Artista A",
      "album_name": "Álbum Z",
      "album_cover_url": "https://...",
      "duration_ms": 214000,
      "total_plays": 112,
      "total_minutes": 399,
      "months_present": 6
    }
  ],
  "special_awards": {
    "faithful_track": {
      "spotify_id": "...",
      "name": "...",
      "artist_name": "...",
      "album_cover_url": "...",
      "months_present": 8,
      "total_plays": 74
    },
    "flash_obsession": {
      "spotify_id": "...",
      "name": "...",
      "artist_name": "...",
      "album_cover_url": "...",
      "peak_month_label": "Setembro",
      "peak_month_plays": 51,
      "total_plays": 54
    }
  },
  "top_albums": [
    {
      "rank": 1,
      "album_name": "Álbum Z",
      "artist_name": "Artista A",
      "album_cover_url": "https://...",
      "total_plays": 230,
      "unique_tracks_played": 11,
      "signature_track_id": "..."
    }
  ],
  "archetype": {
    "id": "chameleon",
    "title": "Camaleão de Fases",
    "subtitle": "Cada mês seu teve uma trilha sonora completamente diferente.",
    "highlights": ["6 líderes diferentes em 8 meses", "54 artistas únicos/mês", "307 horas de som"]
  },
  "soundtrack_plan": {
    "immersion_track_id": "...",
    "eras_track_id": "...",
    "top_artist_track_id": "...",
    "top_track_id": "...",
    "top_album_track_id": "...",
    "finale_track_id": "..."
  }
}
```

### 5.3. `GET /api/v1/wrapped/2026/top200`
Retorna até **200 faixas únicas** do usuário em 2026, ordenadas rigorosamente por `total_plays DESC, total_ms DESC`, prontas para criação da playlist no Spotify:
```json
{
  "year": 2026,
  "total_tracks": 200,
  "playlist_suggested_name": "Tunify Wrapped 2026 — Top 200",
  "playlist_suggested_description": "Suas 200 músicas mais ouvidas de 2026 no Tunify, ordenadas da #1 à #200.",
  "tracks": [
    { "rank": 1, "spotify_id": "...", "uri": "spotify:track:...", "name": "...", "artist_name": "...", "album_cover_url": "...", "total_plays": 112 }
  ]
}
```

### 5.4. `GET /api/v1/wrapped/preview-audio?artist={artist}&track={track}`
Endpoint leve de fallback para **iOS Safari** e **Spotify Free**: consulta a busca pública da API do Deezer (`https://api.deezer.com/search?q=...&limit=1`), extrai a URL de prévia MP3 de 30s (`preview`) e faz cache em memória (TTL 6h) para resposta instantânea.

---

## 6. Plano de Desenvolvimento Orientado por Fases

Cada fase foi projetada para ser **independente, testável e entregável**, permitindo inclusive publicar o **Pop-up Teaser** em produção já ao concluir a **Fase 1**.

---

### FASE 1 — Feature Flag de Campanha & Pop-up Teaser no Dashboard
**Objetivo:** Colocar no ar rapidamente o aviso promocional elegante do *Tunify Wrapped 2026* para os usuários, já preparado com a chave de controle de lançamento (`OFF` / `TEASER` / `LIVE`).

#### Tarefas Backend
- [x] Adicionar `WRAPPED_2026_STAGE: str = "TEASER"` em `backend/app/core/config.py` (lido do `.env` / Render).
- [x] Criar `backend/app/api/v1/endpoints/wrapped.py` inicialmente com `GET /api/v1/wrapped/2026/status` (autenticado via `obter_usuario_atual`).
- [x] Registrar o router `/api/v1/wrapped` em `backend/main.py`.

#### Tarefas Frontend
- [x] Criar `frontend/src/app/core/services/wrapped.service.ts` com `obterStatusWrapped2026()`.
- [x] Criar o componente compacto e premium `frontend/src/app/components/wrapped-teaser-modal/`:
  * Design compacto (estilo card flutuante/modal centralizada pequena), glassmorphism + gradiente vivo animado + badge `EM BREVE • 2026`.
  * Micro-animação de entrada e brilho com **GSAP** (já instalado!).
  * Copy envolvente: *"Seu 2026 está prestes a virar espetáculo. O Tunify Wrapped 2026 chega antes da virada do ano!"* + subtítulo personalizado (*"Estamos reunindo suas músicas desde [Mês]..."*).
  * Botão **"Mal posso esperar ✨"** e botão `×` para fechar.
  * Regra anti-incômodo: salvar timestamp no `localStorage` (`tunify_wrapped_2026_teaser_dismissed_at`) para não reabrir a cada F5 (ex: reexibir apenas após 3 dias ou nunca mais se dispensado).
- [x] Integrar `<app-wrapped-teaser-modal>` em `dashboard.component.html` / `.ts` quando `status.stage === 'TEASER'`.

#### Critério de Aceite da Fase 1
- Com `WRAPPED_2026_STAGE=TEASER`, a pop-up compacta aparece suavemente no Dashboard (mobile e desktop), respeita tema claro/escuro e não reaparece ao recarregar após ser fechada.
- Com `WRAPPED_2026_STAGE=OFF`, nada é exibido.

---

### FASE 2 — Motor Analítico do Wrapped 2026 no Backend + Testes
**Objetivo:** Construir toda a inteligência de agregação anual, Top 200 ordenado, detecção de início dinâmico, arquétipo e fallback de prévia de áudio, com cobertura de testes em Pytest.

#### Tarefas Backend
- [x] Criar `backend/app/schemas/wrapped.py` com modelos Pydantic completos para `WrappedStatusResponse`, `Wrapped2026Response`, `WrappedTop200Response` e `PreviewAudioResponse`.
- [x] Criar `backend/app/services/wrapped_service.py`:
  * **Agregação Híbrida Segura (Meses Fechados + Mês Atual):** Ler `2026-%` em `minutes_listened`, `top_two_hundred`, `monthly_top_artists` **e** verificar se o mês atual de 2026 já existe em `minutes_listened`; se ainda não foi consolidado, somar em tempo real os dados de `monthly_history` (evitando contagem dupla!).
  * **Jornada Dinâmica:** Identificar `first_month`, `last_month`, `active_months_count`, `period_badge` e gerar copy contextualizada.
  * **Top 200 Anual Ordenado:** Somar `play_count` por `spotify_track_id` em todo 2026, hidratar com `TrackCache`, ordenar por `total_plays DESC, total_ms DESC`, `LIMIT 200`.
  * **Prêmios Especiais:** Calcular `faithful_track` (maior nº de meses distintos no Top 200, desempate por plays) e `flash_obsession` (maior razão/pico de plays em um único mês vs. demais meses).
  * **Top Álbuns:** Agrupar os plays de 2026 por `TrackCache.album_name` (ignorando `None`/vazio), retornando Top 3 com capa, artista, plays e `unique_tracks_played`.
  * **Eras Mês a Mês:** Montar array cronológico apenas dos meses ativos com Artista #1 + Música #1 de cada mês.
  * **Quiz de Artista #1:** Selecionar os Top 3 artistas do ano (ou Top 2 se houver menos) e retornar embaralhados com a resposta correta.
  * **Arquétipo Tunify:** Motor determinístico com os 6 arquétipos definidos na Seção 4.2.
  * **Plano de Trilha Sonora (`soundtrack_plan`):** Escolher os IDs de faixas ideais para cada bloco de slides sem dar spoiler da #1 antes da hora.
- [x] Criar `backend/app/services/preview_audio_service.py` com busca assíncrona (`httpx`) no Deezer + cache em memória (TTL 6h) + timeout curto (3s) para nunca travar a UX.
- [x] Expor `GET /api/v1/wrapped/2026`, `GET /api/v1/wrapped/2026/top200` e `GET /api/v1/wrapped/preview-audio` em `backend/app/api/v1/endpoints/wrapped.py`.
- [x] Criar `backend/tests/test_wrapped.py` cobrindo:
  * Usuário ativo desde abril/maio (múltiplos meses + Dezembro em aberto).
  * Usuário que entrou em agosto (verifica `first_month == "2026-08"` e Eras só de Ago→Dez).
  * Usuário novato com apenas 1 mês (`is_newcomer == True`, sem erros de divisão por zero).
  * Usuário sem histórico (resposta elegante/vazia sem 500).
  * Ordenação estrita do Top 200 (maior para menor) e ausência de duplicação se Dezembro já estiver fechado.

#### Critério de Aceite da Fase 2
- Todos os testes de `pytest backend/tests/test_wrapped.py` passando 100%.
- Resposta de `GET /api/v1/wrapped/2026` e `/top200` validada com dados reais/simulados em `< 300ms`.

---

### FASE 3 — Fundação do Frontend: Bibliotecas, Shell de Stories, Gestos & Fundo Fluido
**Objetivo:** Montar o palco visual dos Stories (mobile-first 9:16 + desktop cinema responsivo), navegação gestual completa e fundo animado dinâmico.

#### Tarefas Frontend
- [x] Instalar bibliotecas recomendadas em `frontend/`:
  * `npm install lucide-angular canvas-confetti`
  * `npm install -D @types/canvas-confetti`
- [x] Criar rota lazy `/wrapped/2026` em `frontend/src/app/app.routes.ts` protegida por `authGuard`.
- [x] Expandir `WrappedService` com `obterWrapped2026()`, `obterTop200Anual()` e `obterPreviewAudio(artist, track)` + interfaces TypeScript tipadas (`wrapped.models.ts`).
- [x] Criar estrutura de pasta `frontend/src/app/pages/wrapped-2026/`:
  * `wrapped-2026.component.ts/.html/.scss` (Shell principal dos Stories).
  * **Layout Responsivo:**
    * Mobile (`< 768px`): `100dvh × 100vw`, `overflow: hidden`, respeitando `env(safe-area-inset-top/bottom)`.
    * Desktop (`>= 768px`): Container `9:16` centralizado com bordas arredondadas (`24px`), sombra cinematográfica, setas laterais discretas externas e fundo de tela inteira em *ambient blur* reativo à cor do slide atual.
  * **Barras de Progresso Segmentadas:** 11 segmentos no topo com animação fluida controlada por `requestAnimationFrame` / GSAP (sincronizada com pausa!).
  * **Gestos & Atalhos:**
    * Toque no terço esquerdo → slide anterior; toque nos 2/3 direitos → próximo slide.
    * **Hold-to-pause (segurar o dedo/mouse > 180ms):** pausa timer, pausa timeline GSAP e reduz opacidade dos controles de UI para print limpo!
    * Teclado no Desktop: `ArrowRight`, `ArrowLeft`, `Space` (pausa), `KeyM` (mudo), `Escape` (sair pro Dashboard).
    * Vibração tátil (`navigator.vibrate(15)`) opcional em dispositivos suportados.
  * **Motor de Fundo Fluido (`WrappedBackgroundCanvas`):** Canvas 2D leve com 3–4 *blobs* orgânicos interpolando suavemente as cores extraídas via `fast-average-color` da capa do slide atual.
  * **Tela de Loading Cinemática & Fallback de Elegibilidade:** Animação curta enquanto carrega o JSON do backend, e tela amigável caso o usuário não tenha dados suficientes ainda.

#### Critério de Aceite da Fase 3
- Navegação fluida entre 11 slides placeholder no celular e no desktop, com barra de progresso, hold-to-pause, teclado e troca suave de cores no fundo a 60fps.

---

### FASE 4 — Motor de Áudio Híbrido (Trilha Sonora Sincronizada)
**Objetivo:** Garantir que as músicas do usuário toquem automaticamente durante os Stories com transição suave, funcionando no Desktop, Android e iPhone (Premium e Free).

#### Tarefas Frontend
- [x] Criar `frontend/src/app/core/services/wrapped-audio.service.ts`:
  * **Desbloqueio de Áudio (`unlockAudio()`):** Chamado no clique do botão **"Começar ▶"** do Slide 0 (chama `player.activateElement()` no SDK se disponível + desbloqueia elemento `<audio>` HTML5).
  * **Estratégia Híbrida:**
    1. Se o `PlayerService` (Spotify Web Playback SDK) estiver pronto (`deviceId` ativo e conta Premium): dispara `PUT /me/player/play` com a faixa do slide e **`position_ms` calculado (~35% da duração)** para entrar direto no refrão, com rampa de fade-out / fade-in via `setVolume()`.
    2. Se o SDK não estiver disponível (iOS Safari, conta Free ou erro de conexão): solicita `GET /api/v1/wrapped/preview-audio` e toca o MP3 de 30s via `<audio>` nativo com fade-in/fade-out suave (e loop suave se o usuário ficar muito tempo no slide).
  * **Pré-carregamento:** Enquanto o usuário está no slide `N`, pré-resolve a URL de preview do slide `N+1` para eliminar latência na troca.
  * **Controles:** `toggleMute()`, `pauseForHold()`, `resumeFromHold()`, `stopAndCleanup()` (chamado no `ngOnDestroy` ao sair do Wrapped para nunca deixar áudio preso!).
- [x] Pequeno ajuste no `PlayerService` (`player.service.ts`) para expor: `isReady(): boolean`, `activateElement()` e parâmetro opcional `positionMs` em `tocarFila()` / `tocarFaixaUnica()`.
- [x] Adicionar indicador discreto "Tocando agora: [Música] — [Artista]" com mini equalizador animado no rodapé do Story.

#### Critério de Aceite da Fase 4
- Ao clicar em "Começar ▶", a música começa sem travamento.
- Ao mudar de grupo de slides (ex: entrar na Música #1), a faixa transita suavemente e toca no refrão.
- Testado tanto com SDK ativo quanto simulando fallback `<audio>` (iOS/Free), e botão Mudo funciona instantaneamente.

---

### FASE 5 — Construção dos 11 Slides + Coreografia GSAP & Quiz Interativo
**Objetivo:** Implementar o visual de alto padrão e as animações coreografadas de cada um dos 11 slides (usando `GSAP`, `SplitText`, `lucide-angular` e `canvas-confetti`).

#### Tarefas Frontend (Componentes de Slide em `pages/wrapped-2026/slides/`)
- [x] **Slide 0 (`slide-intro`):** Capa cinematográfica *Tunify Wrapped 2026* + CTA "Começar ▶".
- [x] **Slide 1 (`slide-immersion`):** Badge dinâmico (`MAI → DEZ`), copy personalizada de início, contador GSAP gigante de minutos, equivalência divertida, destaque do Mês de Ouro e mini-gráfico de barras mensais animado.
- [x] **Slide 2 (`slide-eras`):** Timeline visual de todos os meses ativos com capas e Artista/Música #1 de cada mês (scroll/tap interativo sem conflitar com o gesto de avançar slide).
- [x] **Slide 3 (`slide-artist-quiz`):** Quiz interativo com 3 opções reais; trava a barra de progresso até o usuário escolher; feedback visual + som/confete ao acertar.
- [x] **Slide 4 (`slide-top-artist`):** Retrato HD do Artista #1 (Genius), minutos, `%` de domínio, Índice de Lealdade + confete na paleta do artista.
- [x] **Slide 5 (`slide-top-artists-list`):** Pódio/Top 5 Artistas com barras proporcionais animadas.
- [x] **Slide 6 (`slide-top-track`):** Revelação da Música #1 com capa 3D flutuante, plays, horas totais, presença mensal + explosão de confete sincronizada com o refrão.
- [x] **Slide 7 (`slide-top-tracks-awards`):** Top 5 Músicas + cards de **A Fiel Escudeira** e **O Surto Relâmpago** (exibidos condicionalmente se `active_months_count >= 2`).
- [x] **Slide 8 (`slide-top-albums`):** Vitrine estilo disco de vinil saindo da capa para o Top 3 Álbuns do ano.
- [x] **Slide 9 (`slide-archetype`):** Revelação dramática do Arquétipo Tunify com card holográfico, ícone vetorial e os 3 destaques do perfil.
- [x] **Slide 10 (`slide-finale`):** Estrutura do Grand Finale (conectada às ações da Fase 6) + botão "Rever Wrapped" e "Voltar ao Dashboard".
- [x] **Gerenciamento limpo de animações:** Usar `gsap.context()` em cada slide para fazer `revert()` limpo nas trocas rápidas de slide sem vazamento de memória nem animações encavaladas.

#### Critério de Aceite da Fase 5
- Todos os 11 slides renderizam perfeitamente em telas pequenas (`360×640`), médias (`390×844` iPhone), e desktop (`1366×768` / `1920×1080`).
- Trocar rapidamente para frente e para trás não quebra nenhuma animação GSAP.

---

### FASE 6 — Grand Finale: Card Compartilhável 9:16 (4 Temas) & Playlist Top 200 no Spotify
**Objetivo:** Entregar os dois grandes momentos de compartilhamento e retenção do Wrapped.

#### Tarefas Frontend
- [x] **Gerador de Card Compartilhável (`wrapped-card-renderer.service.ts`):**
  * Renderização em **Canvas 2D nativo `1080×1920px`** (proporção perfeita para Instagram Stories e WhatsApp Status).
  * **4 Temas selecionáveis em tempo real:**
    1. *Tunify Neon* (assinatura verde/esmeralda + preto profundo)
    2. *Paleta da Capa #1* (cores extraídas da música #1 do usuário)
    3. *Obsidian Minimal* (grafite editorial + tipografia bold branca)
    4. *Acid Pop* (vibrante magenta/roxo/âmbar estilo festival)
  * Conteúdo do card: Foto/Nome do usuário, badge `2026 • MAI → DEZ`, Capa da Música #1 em destaque, Top 5 Artistas, Top 5 Músicas, Total de Minutos, Arquétipo e assinatura `tunify.app`.
  * **Atenção CORS de imagens no Canvas:** Carregar imagens externas (`i.scdn.co` / Genius) com `crossOrigin = 'anonymous'` + fallback elegante (iniciais/ícone estilizado) caso alguma URL externa bloqueie CORS, garantindo que `canvas.toBlob()` nunca falhe!
  * Botões: **"Baixar Imagem (PNG)"** e **"Compartilhar"** (usando Web Share API `navigator.share({ files: [file] })` no celular com fallback para download direto).
- [x] **Criador da Playlist Top 200 no Spotify (`wrapped-playlist.service.ts`):**
  * Chama `GET /api/v1/wrapped/2026/top200`.
  * Cria a playlist via `SpotifyService.criarPlaylist()` (`"Tunify Wrapped 2026 — Top 200"`).
  * Divide o array de URIs em **lotes de até 100 faixas** (`#1–#100`, depois `#101–#200`) e envia sequencialmente (`concatMap`) via `SpotifyService.adicionarMusicasPlaylist()` preservando rigorosamente a ordem `#1 → #200`.
  * Gera uma **capa quadrada `640×640` JPEG Base64** exclusiva em Canvas (*"TUNIFY WRAPPED 2026 • TOP 200 • [Nome]"* + mosaico/paleta da capa #1) e envia via `SpotifyService.uploadCapaPlaylist()` (garantindo `< 256KB`, exigência oficial do Spotify).
  * UI de progresso passo a passo: *"Criando playlist..."* → *"Adicionando músicas 1–100..."* → *"Adicionando músicas 101–200..."* → *"Aplicando capa exclusiva..."* → **Sucesso + Confete + botão "Abrir no Spotify"** (`external_urls.spotify`).
  * Tratar renovação/erro 401 caso o `spotify_token` tenha expirado durante a sessão.

#### Critério de Aceite da Fase 6
- Card PNG `1080×1920` baixa nítido nos 4 temas tanto no celular quanto no desktop.
- Playlist criada no Spotify contém até 200 faixas na ordem exata da #1 à #200, com a capa personalizada aplicada e botão de abrir direto no app do Spotify.

---

### FASE 7 — Banner Portal no Dashboard, QA Completo & Virada de Chave (`TEASER` → `LIVE`)
**Objetivo:** Conectar o acesso oficial em destaque no Dashboard, validar toda a experiência ponta a ponta e ativar o lançamento.

#### Tarefas Frontend
- [x] Criar componente `frontend/src/app/components/wrapped-banner/`:
  * Card/Banner de alto impacto posicionado no topo do Dashboard (`dashboard.component.html`), exibido exclusivamente quando `status.stage === 'LIVE'` (e substituindo automaticamente o Pop-up Teaser).
  * Visual vibrante com gradiente líquido animado, badge `NOVIDADE • 2026`, preview sutil (*"Suas [X] horas de som viraram retrospectiva"*) e botão pulsante **"Abrir meu Wrapped 2026 →"**.
  * Totalmente responsivo (largura total acima da `dashboard-grid` no desktop e compacto/impactante no mobile).
- [x] Adicionar também um acesso discreto no menu mobile/header durante a janela `LIVE` para facilitar revisitar o Wrapped.
- [x] **Controle de Acesso Antecipado (`WRAPPED_2026_ALLOWED_USERS`):** Permitir liberar o estágio `LIVE` exclusivamente para e-mails/IDs autorizados antes da abertura geral para todos os usuários.

#### Checklist de QA & Virada de Chave
- [ ] Testar fluxo completo em **Android Chrome** (gestos, hold-to-pause, áudio, `navigator.share`, playlist Top 200).
- [ ] Testar fluxo completo em **iPhone Safari** (safe areas, desbloqueio de áudio no Slide 0, fallback MP3 30s, download do Card PNG).
- [ ] Testar no **Desktop** (`1366×768` e `1920×1080`, atalhos de teclado, Web Playback SDK, tema claro/escuro do Dashboard).
- [ ] Validar casos de borda: usuário de abril/maio, usuário de agosto, usuário com 1 mês, artista sem foto no Genius, faixa sem `album_name`, token Spotify expirado.
- [ ] **Go-Live:** Alterar `WRAPPED_2026_STAGE=LIVE` nas variáveis de ambiente do backend (Render) — sem precisar de novo deploy do frontend!

---

## 7. Resumo da Ordem de Execução

| Fase | Foco Principal | Entrega Visível |
| :---: | :--- | :--- |
| **Fase 1** | Feature Flag + Pop-up Teaser | Pop-up promocional animada já pronta para ir ao ar no Dashboard |
| **Fase 2** | Backend Analítico + Top 200 + Fallback Áudio + Pytest | API `/api/v1/wrapped/*` 100% pronta e testada |
| **Fase 3** | Shell Stories 9:16 + Gestos + Fundo Fluido | Palco interativo mobile/desktop pronto a 60fps |
| **Fase 4** | Motor de Áudio Híbrido | Trilha sonora real tocando nos slides (SDK + fallback 30s) |
| **Fase 5** | 11 Slides + GSAP/SplitText + Quiz | Experiência visual completa e coreografada |
| **Fase 6** | Card 9:16 (4 Temas) + Playlist Top 200 | Compartilhamento PNG + criação da playlist de 200 faixas com capa |
| **Fase 7** | Banner no Dashboard + QA + Go-Live | Lançamento oficial virando `WRAPPED_2026_STAGE=LIVE` |
