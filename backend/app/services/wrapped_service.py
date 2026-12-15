from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
import random
import re
from typing import Optional, Set

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.artist import ArtistCache
from app.models.history import (
    MinutesListened,
    MonthlyHistory,
    MonthlyTopArtist,
    MonthlyTopTrack,
    TopTwoHundred,
)
from app.models.track import TrackCache
from app.models.user import User
from app.schemas.wrapped import (
    Wrapped2026Response,
    WrappedArchetype,
    WrappedArtistQuiz,
    WrappedEraArtist,
    WrappedEraItem,
    WrappedEraTrack,
    WrappedFaithfulTrack,
    WrappedFlashObsession,
    WrappedImmersion,
    WrappedJourney,
    WrappedMonthlyPoint,
    WrappedPeakMonth,
    WrappedQuizOption,
    WrappedSoundtrackPlan,
    WrappedSpecialAwards,
    WrappedStage,
    WrappedStatusResponse,
    WrappedTop200Response,
    WrappedTop200TrackItem,
    WrappedTopAlbum,
    WrappedTopArtist,
    WrappedTopTrack,
    WrappedUserInfo,
)
from app.services.listening_history import BRAZIL_TZ

WRAPPED_YEAR = 2026
VALID_STAGES = ("OFF", "TEASER", "LIVE")

RELEASE_LABELS = {
    "OFF": "",
    "TEASER": "Antes da virada do ano",
    "LIVE": "Disponível agora",
}

MESES_NOMES = {
    1: "Janeiro",
    2: "Fevereiro",
    3: "Março",
    4: "Abril",
    5: "Maio",
    6: "Junho",
    7: "Julho",
    8: "Agosto",
    9: "Setembro",
    10: "Outubro",
    11: "Novembro",
    12: "Dezembro",
}

MESES_CURTOS = {
    1: "Jan",
    2: "Fev",
    3: "Mar",
    4: "Abr",
    5: "Mai",
    6: "Jun",
    7: "Jul",
    8: "Ago",
    9: "Set",
    10: "Out",
    11: "Nov",
    12: "Dez",
}


@dataclass
class _TrackMeta:
    spotify_id: str
    name: str
    artist_name: str
    album_name: Optional[str]
    album_cover_url: Optional[str]
    duration_ms: int


@dataclass
class _AggregatedTrack:
    meta: _TrackMeta
    total_plays: int
    total_ms: int
    total_minutes: int
    months_present: int
    plays_by_month: dict[str, int]


@dataclass
class _Aggregated2026:
    active_months: list[str]
    closed_minutes: dict[str, MinutesListened]
    closed_t200_by_month: dict[str, list[TopTwoHundred]]
    closed_artists_by_month: dict[str, list[MonthlyTopArtist]]
    closed_top_track_by_month: dict[str, MonthlyTopTrack]
    hot_ms_by_month: dict[str, int]
    hot_unique_artists_by_month: dict[str, Set[str]]
    hot_artist_ms_by_month: dict[str, dict[str, int]]
    hot_track_plays_by_month: dict[str, dict[str, int]]
    track_meta_map: dict[str, _TrackMeta]
    artist_portrait_map: dict[str, str]
    ranked_tracks: list[_AggregatedTrack]


def _normalizar_stage(stage_raw: str | None) -> WrappedStage:
    stage = (stage_raw or "OFF").strip().upper()
    if stage in VALID_STAGES:
        return stage  # type: ignore[return-value]
    return "OFF"


def _parse_allowed_users(raw: str | None) -> set[str]:
    if not raw:
        return set()
    tokens = re.split(r"[,;\s]+", raw.strip())
    return {t.strip().lower() for t in tokens if t and t.strip()}


def _usuario_na_allowlist(usuario: User, allowed_raw: str | None) -> bool:
    allowed = _parse_allowed_users(allowed_raw)
    if not allowed:
        return True
    email = (usuario.email or "").strip().lower()
    spotify_id = (usuario.spotify_id or "").strip().lower()
    return (bool(email) and email in allowed) or (bool(spotify_id) and spotify_id in allowed)


def _to_brazil_dt(dt: datetime | str) -> datetime:
    if isinstance(dt, str):
        dt = datetime.fromisoformat(dt)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(BRAZIL_TZ)


def _month_bounds_utc(year: int, month: int) -> tuple[datetime, datetime]:
    start_br = datetime(year, month, 1, 0, 0, tzinfo=BRAZIL_TZ)
    if month == 12:
        end_br = datetime(year + 1, 1, 1, 0, 0, tzinfo=BRAZIL_TZ)
    else:
        end_br = datetime(year, month + 1, 1, 0, 0, tzinfo=BRAZIL_TZ)
    return start_br.astimezone(timezone.utc), end_br.astimezone(timezone.utc)


def _mes_valido_2026(mes: str | None) -> bool:
    if not mes or len(mes) != 7 or not mes.startswith(f"{WRAPPED_YEAR}-"):
        return False
    try:
        m = int(mes.split("-")[1])
        return 1 <= m <= 12
    except ValueError:
        return False


def _mes_num(mes: str) -> int:
    return int(mes.split("-")[1])


class WrappedService:
    @staticmethod
    def listar_meses_ativos_2026(db: Session, user_id: int) -> list[str]:
        """Retorna os meses (YYYY-MM) de 2026 em que o usuário possui histórico."""
        prefixo = f"{WRAPPED_YEAR}-"
        active_months: Set[str] = set()

        for (mes,) in db.query(MinutesListened.mes_referencia).filter(
            MinutesListened.user_id == user_id,
            MinutesListened.mes_referencia.like(f"{prefixo}%"),
        ).distinct().all():
            if _mes_valido_2026(mes):
                active_months.add(mes)

        for (mes,) in db.query(TopTwoHundred.mes_referencia).filter(
            TopTwoHundred.user_id == user_id,
            TopTwoHundred.mes_referencia.like(f"{prefixo}%"),
        ).distinct().all():
            if _mes_valido_2026(mes):
                active_months.add(mes)

        inicio_ano_utc = datetime(WRAPPED_YEAR, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc)
        fim_ano_utc = datetime(WRAPPED_YEAR + 1, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc)

        bounds = db.query(
            func.min(MonthlyHistory.played_at),
            func.max(MonthlyHistory.played_at),
        ).filter(
            MonthlyHistory.user_id == user_id,
            MonthlyHistory.played_at >= inicio_ano_utc,
            MonthlyHistory.played_at < fim_ano_utc,
        ).first()

        if bounds and bounds[0] is not None and bounds[1] is not None:
            min_br = _to_brazil_dt(bounds[0])
            max_br = _to_brazil_dt(bounds[1])

            if (min_br.year, min_br.month) == (max_br.year, max_br.month):
                if min_br.year == WRAPPED_YEAR:
                    active_months.add(f"{min_br.year}-{min_br.month:02d}")
            else:
                start_month = min_br.month if min_br.year == WRAPPED_YEAR else 1
                end_month = max_br.month if max_br.year == WRAPPED_YEAR else 12
                for m in range(start_month, end_month + 1):
                    mes_str = f"{WRAPPED_YEAR}-{m:02d}"
                    if mes_str in active_months:
                        continue
                    m_start_utc, m_end_utc = _month_bounds_utc(WRAPPED_YEAR, m)
                    existe = db.query(MonthlyHistory.id).filter(
                        MonthlyHistory.user_id == user_id,
                        MonthlyHistory.played_at >= m_start_utc,
                        MonthlyHistory.played_at < m_end_utc,
                    ).first()
                    if existe is not None:
                        active_months.add(mes_str)

        return sorted(active_months)

    @staticmethod
    def resolver_stage_para_usuario(
        usuario: User,
        stage_raw: str | None,
        allowed_raw: str | None = "",
    ) -> WrappedStage:
        stage = _normalizar_stage(stage_raw)
        if stage == "OFF":
            return "OFF"
        if not _usuario_na_allowlist(usuario, allowed_raw):
            return "TEASER"
        return stage

    @staticmethod
    def verificar_acesso_wrapped_2026(
        usuario: User,
        stage_raw: str | None,
        allowed_raw: str | None = "",
    ) -> None:
        stage = _normalizar_stage(stage_raw)
        if stage == "OFF" or not _usuario_na_allowlist(usuario, allowed_raw):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Tunify Wrapped 2026 ainda está em acesso antecipado.",
            )

    @staticmethod
    def obter_status_2026(
        db: Session,
        usuario: User,
        stage_raw: str | None,
        allowed_raw: str | None = "",
    ) -> WrappedStatusResponse:
        stage = WrappedService.resolver_stage_para_usuario(usuario, stage_raw, allowed_raw)
        meses = WrappedService.listar_meses_ativos_2026(db, usuario.id)
        return WrappedStatusResponse(
            year=WRAPPED_YEAR,
            stage=stage,
            release_label=RELEASE_LABELS[stage],
            eligible=len(meses) > 0,
            first_month=meses[0] if meses else None,
            active_months_count=len(meses),
        )

    @classmethod
    def _carregar_agregado_2026(
        cls,
        db: Session,
        user_id: int,
        incluir_artistas_e_retratos: bool = True,
    ) -> _Aggregated2026:
        prefixo = f"{WRAPPED_YEAR}-"

        closed_minutes: dict[str, MinutesListened] = {}
        for row in db.query(MinutesListened).filter(
            MinutesListened.user_id == user_id,
            MinutesListened.mes_referencia.like(f"{prefixo}%"),
        ).all():
            if _mes_valido_2026(row.mes_referencia):
                closed_minutes[row.mes_referencia] = row

        closed_t200_by_month: dict[str, list[TopTwoHundred]] = defaultdict(list)
        for row in db.query(TopTwoHundred).filter(
            TopTwoHundred.user_id == user_id,
            TopTwoHundred.mes_referencia.like(f"{prefixo}%"),
        ).order_by(TopTwoHundred.mes_referencia, TopTwoHundred.rank_position).all():
            if _mes_valido_2026(row.mes_referencia):
                closed_t200_by_month[row.mes_referencia].append(row)

        closed_artists_by_month: dict[str, list[MonthlyTopArtist]] = defaultdict(list)
        closed_top_track_by_month: dict[str, MonthlyTopTrack] = {}
        if incluir_artistas_e_retratos:
            for row in db.query(MonthlyTopArtist).filter(
                MonthlyTopArtist.user_id == user_id,
                MonthlyTopArtist.mes_referencia.like(f"{prefixo}%"),
            ).order_by(MonthlyTopArtist.mes_referencia, MonthlyTopArtist.rank_position).all():
                if _mes_valido_2026(row.mes_referencia):
                    closed_artists_by_month[row.mes_referencia].append(row)

            for row in db.query(MonthlyTopTrack).filter(
                MonthlyTopTrack.user_id == user_id,
                MonthlyTopTrack.mes_referencia.like(f"{prefixo}%"),
                MonthlyTopTrack.rank_position == 1,
            ).all():
                if _mes_valido_2026(row.mes_referencia):
                    closed_top_track_by_month[row.mes_referencia] = row

        # Carrega tabela quente de 2026 (somente os meses ainda não consolidados contam por categoria)
        inicio_ano_utc = datetime(WRAPPED_YEAR, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc)
        fim_ano_utc = datetime(WRAPPED_YEAR + 1, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc)

        hot_rows = db.query(
            MonthlyHistory.spotify_track_id,
            MonthlyHistory.played_at,
            TrackCache.name,
            TrackCache.artist_name,
            TrackCache.album_name,
            TrackCache.album_cover_url,
            TrackCache.duration_ms,
        ).outerjoin(
            TrackCache, MonthlyHistory.spotify_track_id == TrackCache.spotify_id
        ).filter(
            MonthlyHistory.user_id == user_id,
            MonthlyHistory.played_at >= inicio_ano_utc,
            MonthlyHistory.played_at < fim_ano_utc,
        ).all()

        hot_ms_by_month: dict[str, int] = defaultdict(int)
        hot_unique_artists_by_month: dict[str, Set[str]] = defaultdict(set)
        hot_artist_ms_by_month: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
        hot_track_plays_by_month: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
        track_meta_map: dict[str, _TrackMeta] = {}
        hot_months_seen: Set[str] = set()

        for track_id, played_at, t_name, t_artist, t_album, t_cover, t_dur in hot_rows:
            dt_br = _to_brazil_dt(played_at)
            if dt_br.year != WRAPPED_YEAR:
                continue
            mes = f"{dt_br.year}-{dt_br.month:02d}"
            hot_months_seen.add(mes)

            dur_ms = t_dur or 0
            if mes not in closed_minutes:
                hot_ms_by_month[mes] += dur_ms
                if t_artist:
                    hot_unique_artists_by_month[mes].add(t_artist)

            if incluir_artistas_e_retratos and mes not in closed_artists_by_month and t_artist:
                hot_artist_ms_by_month[mes][t_artist] += dur_ms

            if mes not in closed_t200_by_month:
                hot_track_plays_by_month[mes][track_id] += 1

            if track_id not in track_meta_map and t_name is not None:
                track_meta_map[track_id] = _TrackMeta(
                    spotify_id=track_id,
                    name=t_name,
                    artist_name=t_artist or "Artista Desconhecido",
                    album_name=t_album,
                    album_cover_url=t_cover,
                    duration_ms=dur_ms,
                )

        # Soma plays anuais por faixa (fechados + meses abertos sem contagem dupla)
        plays_by_track_month: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
        for mes, rows in closed_t200_by_month.items():
            for row in rows:
                plays_by_track_month[row.spotify_track_id][mes] += row.play_count

        for mes, track_counts in hot_track_plays_by_month.items():
            if mes in closed_t200_by_month:
                continue
            for track_id, cnt in track_counts.items():
                plays_by_track_month[track_id][mes] += cnt

        # Hidrata em lote os IDs que vieram de tabelas fechadas (TopTwoHundred / MonthlyTopTrack)
        all_needed_track_ids = set(plays_by_track_month.keys()) | {
            row.spotify_track_id for row in closed_top_track_by_month.values()
        }
        missing_track_ids = [tid for tid in all_needed_track_ids if tid not in track_meta_map]
        if missing_track_ids:
            for t in db.query(TrackCache).filter(TrackCache.spotify_id.in_(missing_track_ids)).all():
                track_meta_map[t.spotify_id] = _TrackMeta(
                    spotify_id=t.spotify_id,
                    name=t.name,
                    artist_name=t.artist_name or "Artista Desconhecido",
                    album_name=t.album_name,
                    album_cover_url=t.album_cover_url,
                    duration_ms=t.duration_ms or 0,
                )

        # Monta ranking anual ordenado estritamente por plays DESC, ms DESC
        ranked_tracks: list[_AggregatedTrack] = []
        for track_id, per_month in plays_by_track_month.items():
            total_plays = sum(per_month.values())
            if total_plays <= 0:
                continue
            meta = track_meta_map.get(
                track_id,
                _TrackMeta(
                    spotify_id=track_id,
                    name=track_id,
                    artist_name="Artista Desconhecido",
                    album_name=None,
                    album_cover_url=None,
                    duration_ms=0,
                ),
            )
            total_ms = total_plays * meta.duration_ms
            ranked_tracks.append(
                _AggregatedTrack(
                    meta=meta,
                    total_plays=total_plays,
                    total_ms=total_ms,
                    total_minutes=round(total_ms / 60000) if total_ms > 0 else 0,
                    months_present=sum(1 for c in per_month.values() if c > 0),
                    plays_by_month=dict(per_month),
                )
            )

        ranked_tracks.sort(key=lambda item: (-item.total_plays, -item.total_ms, item.meta.spotify_id))

        artist_portrait_map: dict[str, str] = {}
        if incluir_artistas_e_retratos:
            candidate_artists: Set[str] = set()
            for rows in closed_artists_by_month.values():
                for r in rows:
                    candidate_artists.add(r.artist_name)
            for artist_dict in hot_artist_ms_by_month.values():
                candidate_artists.update(artist_dict.keys())
            for item in ranked_tracks[:30]:
                candidate_artists.add(item.meta.artist_name)

            if candidate_artists:
                for ac in db.query(ArtistCache).filter(ArtistCache.name.in_(list(candidate_artists))).all():
                    if ac.profile_image_url and ac.name not in artist_portrait_map:
                        artist_portrait_map[ac.name] = ac.profile_image_url

        active_months = sorted(
            set(closed_minutes.keys())
            | set(closed_t200_by_month.keys())
            | set(closed_artists_by_month.keys())
            | hot_months_seen
        )

        return _Aggregated2026(
            active_months=active_months,
            closed_minutes=closed_minutes,
            closed_t200_by_month=closed_t200_by_month,
            closed_artists_by_month=closed_artists_by_month,
            closed_top_track_by_month=closed_top_track_by_month,
            hot_ms_by_month=hot_ms_by_month,
            hot_unique_artists_by_month=hot_unique_artists_by_month,
            hot_artist_ms_by_month=hot_artist_ms_by_month,
            hot_track_plays_by_month=hot_track_plays_by_month,
            track_meta_map=track_meta_map,
            artist_portrait_map=artist_portrait_map,
            ranked_tracks=ranked_tracks,
        )

    @staticmethod
    def _construir_jornada(active_months: list[str]) -> WrappedJourney:
        if not active_months:
            return WrappedJourney(
                first_month=None,
                last_month=None,
                active_months_count=0,
                period_badge=str(WRAPPED_YEAR),
                intro_headline="Sua retrospectiva de 2026 ainda está esperando os primeiros plays no Tunify.",
                is_newcomer=False,
            )

        first_month = active_months[0]
        last_month = active_months[-1]
        count = len(active_months)
        m_ini = _mes_num(first_month)
        m_fim = _mes_num(last_month)

        if first_month == last_month:
            period_badge = MESES_CURTOS[m_ini].upper()
        else:
            period_badge = f"{MESES_CURTOS[m_ini].upper()} → {MESES_CURTOS[m_fim].upper()}"

        nome_ini = MESES_NOMES[m_ini]
        if count >= 6:
            headline = (
                f"Sua história no Tunify começou em {nome_ini}. "
                f"Em {count} meses, você transformou 2026 em trilha sonora."
            )
        elif count >= 2:
            headline = (
                f"Você chegou em {nome_ini}, mas chegou fazendo barulho — "
                f"{count} meses intensos de música sem pausa."
            )
        else:
            headline = (
                f"Sua jornada no Tunify acabou de começar em {nome_ini} — "
                f"e esse primeiro capítulo já diz muito sobre você."
            )

        return WrappedJourney(
            first_month=first_month,
            last_month=last_month,
            active_months_count=count,
            period_badge=period_badge,
            intro_headline=headline,
            is_newcomer=count == 1,
        )

    @staticmethod
    def _construir_imersao(agg: _Aggregated2026) -> WrappedImmersion:
        monthly_series: list[WrappedMonthlyPoint] = []
        for mes in agg.active_months:
            if mes in agg.closed_minutes:
                row = agg.closed_minutes[mes]
                minutes = row.total_minutes or 0
                unique_artists = row.total_unique_artists or 0
            else:
                minutes = int(agg.hot_ms_by_month.get(mes, 0) // 60000)
                unique_artists = len(agg.hot_unique_artists_by_month.get(mes, set()))

            monthly_series.append(
                WrappedMonthlyPoint(
                    mes=mes,
                    label=MESES_CURTOS[_mes_num(mes)],
                    minutes=minutes,
                    unique_artists=unique_artists,
                )
            )

        total_minutes = sum(p.minutes for p in monthly_series)
        total_hours = round(total_minutes / 60) if total_minutes > 0 else 0
        equivalent_days = round(total_minutes / 1440, 1) if total_minutes > 0 else 0.0

        if total_hours >= 48:
            voos = total_hours // 24
            fun_comparison = f"equivalente a {voos} voos diretos de São Paulo a Tóquio"
        elif total_hours >= 3:
            filmes = max(1, round(total_minutes / 120))
            fun_comparison = f"equivalente a {filmes} filmes seguidos sem pausa"
        elif total_minutes > 0:
            fun_comparison = f"equivalente a {total_minutes} minutos de imersão pura"
        else:
            fun_comparison = "pronto para dar o play nos próximos capítulos"

        avg_artists = (
            round(sum(p.unique_artists for p in monthly_series) / len(monthly_series))
            if monthly_series
            else 0
        )

        peak_month = None
        if monthly_series:
            pico = max(monthly_series, key=lambda p: (p.minutes, p.mes))
            peak_month = WrappedPeakMonth(
                mes=pico.mes,
                label=MESES_NOMES[_mes_num(pico.mes)],
                minutes=pico.minutes,
            )

        return WrappedImmersion(
            total_minutes=total_minutes,
            total_hours=total_hours,
            equivalent_days=equivalent_days,
            fun_comparison=fun_comparison,
            total_unique_artists_avg=avg_artists,
            peak_month=peak_month,
            monthly_series=monthly_series,
        )

    @staticmethod
    def _construir_top_artistas(agg: _Aggregated2026) -> list[WrappedTopArtist]:
        artist_minutes: dict[str, int] = defaultdict(int)
        artist_months_top15: dict[str, Set[str]] = defaultdict(set)
        artist_mta_cover: dict[str, str] = {}
        total_top15_minutes = 0

        for mes in agg.active_months:
            if mes in agg.closed_artists_by_month:
                for row in agg.closed_artists_by_month[mes]:
                    mins = row.minutes_listened or 0
                    artist_minutes[row.artist_name] += mins
                    total_top15_minutes += mins
                    if row.rank_position <= 15:
                        artist_months_top15[row.artist_name].add(mes)
                    if row.artist_image_url and row.artist_name not in artist_mta_cover:
                        artist_mta_cover[row.artist_name] = row.artist_image_url
            elif mes in agg.hot_artist_ms_by_month:
                ranking_aberto = sorted(
                    agg.hot_artist_ms_by_month[mes].items(),
                    key=lambda kv: (-kv[1], kv[0]),
                )[:15]
                for artist_name, ms in ranking_aberto:
                    mins = int(ms // 60000)
                    artist_minutes[artist_name] += mins
                    total_top15_minutes += mins
                    artist_months_top15[artist_name].add(mes)

        # Associa faixa-assinatura (mais ouvida em 2026) e capa reserva por artista
        artist_signature: dict[str, str] = {}
        artist_track_cover: dict[str, str] = {}
        for item in agg.ranked_tracks:
            art = item.meta.artist_name
            if art not in artist_signature:
                artist_signature[art] = item.meta.spotify_id
            if item.meta.album_cover_url and art not in artist_track_cover:
                artist_track_cover[art] = item.meta.album_cover_url

        ordered = sorted(
            artist_minutes.items(),
            key=lambda kv: (-kv[1], -len(artist_months_top15[kv[0]]), kv[0]),
        )[:5]

        result: list[WrappedTopArtist] = []
        for rank, (name, mins) in enumerate(ordered, start=1):
            dominance = (
                round((mins / total_top15_minutes) * 100, 1)
                if total_top15_minutes > 0
                else 0.0
            )
            image_url = (
                agg.artist_portrait_map.get(name)
                or artist_mta_cover.get(name)
                or artist_track_cover.get(name)
            )
            result.append(
                WrappedTopArtist(
                    rank=rank,
                    name=name,
                    image_url=image_url,
                    total_minutes=mins,
                    dominance_pct=dominance,
                    months_in_top15=len(artist_months_top15[name]),
                    signature_track_id=artist_signature.get(name),
                )
            )
        return result

    @staticmethod
    def _construir_eras(agg: _Aggregated2026) -> list[WrappedEraItem]:
        # Mapa auxiliar de capas por artista para fallback quando não houver ArtistCache
        artist_cover_fallback: dict[str, str] = {}
        for item in agg.ranked_tracks:
            if item.meta.album_cover_url and item.meta.artist_name not in artist_cover_fallback:
                artist_cover_fallback[item.meta.artist_name] = item.meta.album_cover_url

        eras: list[WrappedEraItem] = []
        for mes in agg.active_months:
            era_artist: Optional[WrappedEraArtist] = None
            if mes in agg.closed_artists_by_month and agg.closed_artists_by_month[mes]:
                top_a = agg.closed_artists_by_month[mes][0]
                era_artist = WrappedEraArtist(
                    name=top_a.artist_name,
                    image_url=(
                        agg.artist_portrait_map.get(top_a.artist_name)
                        or top_a.artist_image_url
                        or artist_cover_fallback.get(top_a.artist_name)
                    ),
                    minutes=top_a.minutes_listened or 0,
                )
            elif agg.hot_artist_ms_by_month.get(mes):
                best_name, best_ms = max(
                    agg.hot_artist_ms_by_month[mes].items(),
                    key=lambda kv: (kv[1], kv[0]),
                )
                era_artist = WrappedEraArtist(
                    name=best_name,
                    image_url=agg.artist_portrait_map.get(best_name) or artist_cover_fallback.get(best_name),
                    minutes=int(best_ms // 60000),
                )

            era_track: Optional[WrappedEraTrack] = None
            best_track_id: Optional[str] = None
            best_plays = 0

            if mes in agg.closed_t200_by_month and agg.closed_t200_by_month[mes]:
                top_t = agg.closed_t200_by_month[mes][0]
                best_track_id = top_t.spotify_track_id
                best_plays = top_t.play_count
            elif mes in agg.closed_top_track_by_month:
                top_mt = agg.closed_top_track_by_month[mes]
                best_track_id = top_mt.spotify_track_id
                best_plays = top_mt.play_count
            elif agg.hot_track_plays_by_month.get(mes):
                best_track_id, best_plays = max(
                    agg.hot_track_plays_by_month[mes].items(),
                    key=lambda kv: (kv[1], kv[0]),
                )

            if best_track_id:
                meta = agg.track_meta_map.get(best_track_id)
                era_track = WrappedEraTrack(
                    spotify_id=best_track_id,
                    name=meta.name if meta else best_track_id,
                    artist_name=meta.artist_name if meta else "Artista Desconhecido",
                    album_cover_url=meta.album_cover_url if meta else None,
                    plays=best_plays,
                )

            eras.append(
                WrappedEraItem(
                    mes=mes,
                    label=MESES_NOMES[_mes_num(mes)],
                    top_artist=era_artist,
                    top_track=era_track,
                )
            )
        return eras

    @staticmethod
    def _construir_premios_especiais(
        agg: _Aggregated2026,
        active_months_count: int,
    ) -> WrappedSpecialAwards:
        if active_months_count < 2 or not agg.ranked_tracks:
            return WrappedSpecialAwards(faithful_track=None, flash_obsession=None)

        candidatos_top = agg.ranked_tracks[:200]
        top_1_id = candidatos_top[0].meta.spotify_id
        fiel = max(
            candidatos_top,
            key=lambda item: (
                item.months_present,
                item.meta.spotify_id != top_1_id,
                item.total_plays,
                item.total_ms,
                item.meta.spotify_id,
            ),
        )
        faithful_award = (
            WrappedFaithfulTrack(
                spotify_id=fiel.meta.spotify_id,
                name=fiel.meta.name,
                artist_name=fiel.meta.artist_name,
                album_cover_url=fiel.meta.album_cover_url,
                months_present=fiel.months_present,
                total_plays=fiel.total_plays,
            )
            if fiel.months_present >= 2
            else None
        )

        # Surto Relâmpago: maior pico concentrado em um único mês
        pool_surto = [t for t in candidatos_top if t.total_plays >= 3] or candidatos_top
        if faithful_award and len(pool_surto) > 1:
            alternativos = [t for t in pool_surto if t.meta.spotify_id != faithful_award.spotify_id]
            if alternativos:
                pool_surto = alternativos

        def _surto_score(item: _AggregatedTrack) -> tuple[float, int, int]:
            peak_mes, peak_plays = max(item.plays_by_month.items(), key=lambda kv: (kv[1], kv[0]))
            score = peak_plays * (peak_plays / max(1, item.total_plays))
            return (round(score, 4), peak_plays, item.total_plays)

        surto = max(pool_surto, key=_surto_score)
        peak_mes, peak_plays = max(surto.plays_by_month.items(), key=lambda kv: (kv[1], kv[0]))
        flash_award = WrappedFlashObsession(
            spotify_id=surto.meta.spotify_id,
            name=surto.meta.name,
            artist_name=surto.meta.artist_name,
            album_cover_url=surto.meta.album_cover_url,
            peak_month_label=MESES_NOMES[_mes_num(peak_mes)],
            peak_month_plays=peak_plays,
            total_plays=surto.total_plays,
        )

        return WrappedSpecialAwards(
            faithful_track=faithful_award,
            flash_obsession=flash_award,
        )

    @staticmethod
    def _construir_top_albuns(agg: _Aggregated2026) -> list[WrappedTopAlbum]:
        album_groups: dict[str, dict] = {}
        for item in agg.ranked_tracks:
            raw_album = (item.meta.album_name or "").strip()
            if not raw_album or raw_album == "-":
                continue
            key = raw_album.lower()
            if key not in album_groups:
                album_groups[key] = {
                    "album_name": raw_album,
                    "artist_name": item.meta.artist_name,
                    "album_cover_url": item.meta.album_cover_url,
                    "total_plays": 0,
                    "tracks": set(),
                    "signature_track_id": item.meta.spotify_id,
                }
            grp = album_groups[key]
            grp["total_plays"] += item.total_plays
            grp["tracks"].add(item.meta.spotify_id)
            if not grp["album_cover_url"] and item.meta.album_cover_url:
                grp["album_cover_url"] = item.meta.album_cover_url

        ordered = sorted(
            album_groups.values(),
            key=lambda g: (-g["total_plays"], -len(g["tracks"]), g["album_name"]),
        )[:3]

        return [
            WrappedTopAlbum(
                rank=idx,
                album_name=grp["album_name"],
                artist_name=grp["artist_name"],
                album_cover_url=grp["album_cover_url"],
                total_plays=grp["total_plays"],
                unique_tracks_played=len(grp["tracks"]),
                signature_track_id=grp["signature_track_id"],
            )
            for idx, grp in enumerate(ordered, start=1)
        ]

    @staticmethod
    def _construir_quiz(top_artists: list[WrappedTopArtist], user_id: int) -> WrappedArtistQuiz:
        if not top_artists:
            return WrappedArtistQuiz(options=[], correct_artist_name=None)

        opcoes = [
            WrappedQuizOption(name=a.name, image_url=a.image_url)
            for a in top_artists[:3]
        ]
        correta = top_artists[0].name
        random.Random(f"wrapped-{WRAPPED_YEAR}-{user_id}").shuffle(opcoes)
        return WrappedArtistQuiz(options=opcoes, correct_artist_name=correta)

    @staticmethod
    def _construir_arquetipo(
        immersion: WrappedImmersion,
        top_artists: list[WrappedTopArtist],
        top_200: list[_AggregatedTrack],
        eras: list[WrappedEraItem],
        active_months_count: int,
    ) -> WrappedArchetype:
        if active_months_count == 0 or not top_200:
            return WrappedArchetype(
                id="curator",
                title="Curador Equilibrado",
                subtitle="Seu radar musical de 2026 está pronto para os próximos capítulos.",
                highlights=[
                    f"{immersion.total_hours} horas de som",
                    f"{immersion.total_unique_artists_avg} artistas únicos/mês",
                    f"{active_months_count} meses ativos",
                ],
            )

        top_artist = top_artists[0] if top_artists else None
        top_track = top_200[0]
        total_top200_plays = sum(t.total_plays for t in top_200)

        era_leaders = [e.top_artist.name for e in eras if e.top_artist is not None]
        changes = sum(
            1 for i in range(1, len(era_leaders)) if era_leaders[i] != era_leaders[i - 1]
        )
        change_ratio = (changes / (len(era_leaders) - 1)) if len(era_leaders) >= 2 else 0.0

        # 1. Monogâmico Musical
        if top_artist and top_artist.dominance_pct >= 28.0:
            return WrappedArchetype(
                id="monogamous",
                title="Monogâmico Musical",
                subtitle=f"Quando {top_artist.name} toca, o resto da fila espera.",
                highlights=[
                    f"{top_artist.dominance_pct}% do seu Top 15 em {top_artist.name}",
                    f"{top_artist.total_minutes} min só com seu #1",
                    f"{top_artist.months_in_top15} meses no seu Top 15",
                ],
            )

        # 2. Viciado em Replay
        replay_share = (top_track.total_plays / total_top200_plays) if total_top200_plays > 0 else 0.0
        if top_track.total_plays >= 45 or (total_top200_plays >= 50 and replay_share >= 0.06):
            return WrappedArchetype(
                id="replay_addict",
                title="Viciado em Replay",
                subtitle=f'Você não se cansa de apertar repeat em "{top_track.meta.name}".',
                highlights=[
                    f"{top_track.total_plays} plays na sua #1",
                    f"{round(replay_share * 100, 1)}% dos plays do Top 200",
                    f"{immersion.total_hours} horas de som",
                ],
            )

        # 3. Camaleão de Fases
        if len(era_leaders) >= 2 and change_ratio >= 0.6:
            lideres_unicos = len(set(era_leaders))
            return WrappedArchetype(
                id="chameleon",
                title="Camaleão de Fases",
                subtitle="Cada mês seu teve uma trilha sonora completamente diferente.",
                highlights=[
                    f"{lideres_unicos} líderes diferentes em {active_months_count} meses",
                    f"{immersion.total_unique_artists_avg} artistas únicos/mês",
                    f"{immersion.total_hours} horas de som",
                ],
            )

        # 4. Explorador Infinito
        hours_per_month = (immersion.total_minutes / 60.0) / max(1, active_months_count)
        discovery_ratio = (
            immersion.total_unique_artists_avg / max(1.0, hours_per_month)
            if immersion.total_minutes >= 60
            else 0.0
        )
        if immersion.total_unique_artists_avg >= 60 or (
            immersion.total_unique_artists_avg >= 25 and discovery_ratio >= 3.0
        ):
            return WrappedArchetype(
                id="explorer",
                title="Explorador Infinito",
                subtitle="Sua curiosidade musical não conhece fronteiras nem zonas de conforto.",
                highlights=[
                    f"{immersion.total_unique_artists_avg} artistas únicos/mês",
                    f"{len(top_200)} faixas marcantes no ano",
                    f"{immersion.total_hours} horas de som",
                ],
            )

        # 5. Maratonista Sonoro
        avg_minutes_month = immersion.total_minutes / max(1, active_months_count)
        if avg_minutes_month >= 3000:
            return WrappedArchetype(
                id="marathoner",
                title="Maratonista Sonoro",
                subtitle="Música não é detalhe na sua rotina — é o ritmo do seu dia inteiro.",
                highlights=[
                    f"{round(avg_minutes_month)} min/mês em média",
                    f"{immersion.total_hours} horas acumuladas",
                    f"{immersion.equivalent_days} dias seguidos ouvindo",
                ],
            )

        # 6. Curador Equilibrado (Fallback)
        return WrappedArchetype(
            id="curator",
            title="Curador Equilibrado",
            subtitle="Você sabe dosar novidades e clássicos pessoais com precisão.",
            highlights=[
                f"{immersion.total_hours} horas de som",
                f"{immersion.total_unique_artists_avg} artistas únicos/mês",
                f"{top_track.total_plays} plays na sua #1",
            ],
        )

    @staticmethod
    def _construir_plano_trilha(
        top_200: list[_AggregatedTrack],
        immersion: WrappedImmersion,
        eras: list[WrappedEraItem],
        top_artists: list[WrappedTopArtist],
        top_albums: list[WrappedTopAlbum],
    ) -> WrappedSoundtrackPlan:
        ids = [t.meta.spotify_id for t in top_200]
        top_1_id = ids[0] if len(ids) >= 1 else None
        top_2_id = ids[1] if len(ids) >= 2 else top_1_id
        top_3_id = ids[2] if len(ids) >= 3 else (ids[1] if len(ids) >= 2 else top_1_id)

        eras_track_id: Optional[str] = None
        if immersion.peak_month:
            for era in eras:
                if era.mes == immersion.peak_month.mes and era.top_track:
                    eras_track_id = era.top_track.spotify_id
                    break
        if not eras_track_id or eras_track_id == top_1_id:
            for era in eras:
                if era.top_track and era.top_track.spotify_id != top_1_id:
                    eras_track_id = era.top_track.spotify_id
                    break
        if not eras_track_id:
            eras_track_id = top_2_id

        top_artist_track_id = (
            top_artists[0].signature_track_id
            if top_artists and top_artists[0].signature_track_id
            else top_1_id
        )
        top_album_track_id = (
            top_albums[0].signature_track_id
            if top_albums and top_albums[0].signature_track_id
            else top_2_id
        )

        return WrappedSoundtrackPlan(
            immersion_track_id=top_3_id,
            eras_track_id=eras_track_id,
            top_artist_track_id=top_artist_track_id,
            top_track_id=top_1_id,
            top_album_track_id=top_album_track_id,
            finale_track_id=top_2_id,
        )

    @classmethod
    def gerar_wrapped_2026(cls, db: Session, usuario: User) -> Wrapped2026Response:
        agg = cls._carregar_agregado_2026(db, usuario.id, incluir_artistas_e_retratos=True)
        top_200 = agg.ranked_tracks[:200]

        journey = cls._construir_jornada(agg.active_months)
        immersion = cls._construir_imersao(agg)
        top_artists = cls._construir_top_artistas(agg)
        eras = cls._construir_eras(agg)
        special_awards = cls._construir_premios_especiais(agg, journey.active_months_count)
        top_albums = cls._construir_top_albuns(agg)
        artist_quiz = cls._construir_quiz(top_artists, usuario.id)
        archetype = cls._construir_arquetipo(
            immersion, top_artists, top_200, eras, journey.active_months_count
        )
        soundtrack_plan = cls._construir_plano_trilha(
            top_200, immersion, eras, top_artists, top_albums
        )

        top_tracks_schema = [
            WrappedTopTrack(
                rank=idx,
                spotify_id=item.meta.spotify_id,
                uri=f"spotify:track:{item.meta.spotify_id}",
                name=item.meta.name,
                artist_name=item.meta.artist_name,
                album_name=item.meta.album_name,
                album_cover_url=item.meta.album_cover_url,
                duration_ms=item.meta.duration_ms,
                total_plays=item.total_plays,
                total_minutes=item.total_minutes,
                months_present=item.months_present,
            )
            for idx, item in enumerate(top_200[:5], start=1)
        ]

        return Wrapped2026Response(
            year=WRAPPED_YEAR,
            eligible=journey.active_months_count > 0,
            user=WrappedUserInfo(
                display_name=usuario.display_name or usuario.email or usuario.spotify_id,
                foto_perfil=usuario.foto_perfil,
            ),
            journey=journey,
            immersion=immersion,
            eras=eras,
            artist_quiz=artist_quiz,
            top_artists=top_artists,
            top_tracks=top_tracks_schema,
            special_awards=special_awards,
            top_albums=top_albums,
            archetype=archetype,
            soundtrack_plan=soundtrack_plan,
        )

    @classmethod
    def obter_top200_2026(cls, db: Session, usuario: User) -> WrappedTop200Response:
        agg = cls._carregar_agregado_2026(db, usuario.id, incluir_artistas_e_retratos=False)
        top_200 = agg.ranked_tracks[:200]
        tracks = [
            WrappedTop200TrackItem(
                rank=idx,
                spotify_id=item.meta.spotify_id,
                uri=f"spotify:track:{item.meta.spotify_id}",
                name=item.meta.name,
                artist_name=item.meta.artist_name,
                album_cover_url=item.meta.album_cover_url,
                total_plays=item.total_plays,
            )
            for idx, item in enumerate(top_200, start=1)
        ]
        return WrappedTop200Response(
            year=WRAPPED_YEAR,
            total_tracks=len(tracks),
            tracks=tracks,
        )
