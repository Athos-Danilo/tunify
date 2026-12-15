"""Testes isolados das Fases 1 e 2 do Tunify Wrapped 2026."""
import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.endpoints import wrapped
from app.core.database import Base, get_db
from app.core.security import criar_token_jwt
from app.models.artist import ArtistCache
from app.models.history import (
    MinutesListened,
    MonthlyHistory,
    MonthlyTopArtist,
    TopTwoHundred,
)
from app.models.track import TrackCache
from app.models.user import User
from app.services.preview_audio_service import PreviewAudioService


@pytest.fixture
def wrapped_lab(monkeypatch):
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_STAGE", "TEASER")
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_ALLOWED_USERS", "")
    PreviewAudioService.clear_cache()

    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)

    with Session() as db:
        db.add_all([
            User(spotify_id="veterano", email="veterano@test.com", access_token="tok", display_name="Veterano"),
            User(spotify_id="agosto", email="agosto@test.com", access_token="tok", display_name="Agosto"),
            User(spotify_id="novato", email="novato@test.com", access_token="tok", display_name="Novato"),
            User(spotify_id="vazio", email="vazio@test.com", access_token="tok", display_name="Vazio"),
            User(spotify_id="duplicado", email="duplicado@test.com", access_token="tok", display_name="Duplicado"),
        ])
        db.commit()

        # Catálogo de faixas e artistas no cache
        tracks = [
            TrackCache(spotify_id="trk_top1", name="Hino #1", artist_name="Artista Alfa", album_name="Álbum Ouro", album_cover_url="https://img/alfa.jpg", duration_ms=240_000),
            TrackCache(spotify_id="trk_top2", name="Hino #2", artist_name="Artista Beta", album_name="Álbum Prata", album_cover_url="https://img/beta.jpg", duration_ms=200_000),
            TrackCache(spotify_id="trk_top3", name="Hino #3", artist_name="Artista Gama", album_name="Álbum Bronze", album_cover_url="https://img/gama.jpg", duration_ms=180_000),
            TrackCache(spotify_id="trk_fiel", name="Fiel Escudeira", artist_name="Artista Alfa", album_name="Álbum Ouro", album_cover_url="https://img/ouro2.jpg", duration_ms=210_000),
            TrackCache(spotify_id="trk_surto", name="Surto de Setembro", artist_name="Artista Delta", album_name="EP Relâmpago", album_cover_url="https://img/surto.jpg", duration_ms=190_000),
            TrackCache(spotify_id="trk_sem_album", name="Single Sem Álbum", artist_name="Artista Gama", album_name=None, album_cover_url="https://img/single.jpg", duration_ms=180_000),
        ]
        # Faixas extras para testar limite estrito de 200 músicas
        for i in range(1, 211):
            tracks.append(
                TrackCache(
                    spotify_id=f"bulk_{i:03d}",
                    name=f"Faixa Bulk {i}",
                    artist_name=f"Artista Bulk {i % 5}",
                    album_name="Coletânea 2026" if i <= 5 else "",
                    album_cover_url="https://img/bulk.jpg",
                    duration_ms=180_000 + i * 100,
                )
            )
        db.add_all(tracks)

        db.add_all([
            ArtistCache(spotify_id="sp_alfa", name="Artista Alfa", profile_image_url="https://genius/alfa_hd.jpg"),
            ArtistCache(spotify_id="sp_beta", name="Artista Beta", profile_image_url="https://genius/beta_hd.jpg"),
            ArtistCache(spotify_id="sp_gama", name="Artista Gama", profile_image_url=None),
        ])
        db.commit()

        veterano = db.query(User).filter_by(spotify_id="veterano").one()
        agosto = db.query(User).filter_by(spotify_id="agosto").one()
        novato = db.query(User).filter_by(spotify_id="novato").one()
        duplicado = db.query(User).filter_by(spotify_id="duplicado").one()

        # 1) VETERANO: Mai..Nov fechados + Dez em aberto no MonthlyHistory
        closed_months_vet = ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
        for idx, mes in enumerate(closed_months_vet, start=1):
            mins = 2000 if mes == "2026-08" else 1000 + idx * 50
            db.add(MinutesListened(
                user_id=veterano.id,
                mes_referencia=mes,
                total_minutes=mins,
                total_unique_artists=35,
            ))
            # Líderes diferentes na maioria dos meses para testar eras + artistas
            lider = "Artista Alfa" if idx % 2 == 1 else "Artista Beta"
            segundo = "Artista Beta" if lider == "Artista Alfa" else "Artista Alfa"
            db.add(MonthlyTopArtist(user_id=veterano.id, mes_referencia=mes, artist_spotify_id=lider, artist_name=lider, artist_image_url="https://fallback/1.jpg", minutes_listened=400, rank_position=1))
            db.add(MonthlyTopArtist(user_id=veterano.id, mes_referencia=mes, artist_spotify_id=segundo, artist_name=segundo, artist_image_url="https://fallback/2.jpg", minutes_listened=300, rank_position=2))
            db.add(MonthlyTopArtist(user_id=veterano.id, mes_referencia=mes, artist_spotify_id="Artista Gama", artist_name="Artista Gama", artist_image_url="https://fallback/gama.jpg", minutes_listened=200, rank_position=3))

            # Fiel Escudeira presente em todos os 7 meses fechados (+ Dezembro = 8 meses)
            db.add(TopTwoHundred(user_id=veterano.id, mes_referencia=mes, spotify_track_id="trk_fiel", play_count=6, rank_position=4))
            if idx <= 5:
                db.add(TopTwoHundred(user_id=veterano.id, mes_referencia=mes, spotify_track_id="trk_top1", play_count=16, rank_position=1))
            db.add(TopTwoHundred(user_id=veterano.id, mes_referencia=mes, spotify_track_id="trk_top2", play_count=10, rank_position=2))
            db.add(TopTwoHundred(user_id=veterano.id, mes_referencia=mes, spotify_track_id="trk_top3", play_count=8, rank_position=3))

        # Surto Relâmpago concentrado em Setembro (52 plays em Set, 2 em Out)
        db.add(TopTwoHundred(user_id=veterano.id, mes_referencia="2026-09", spotify_track_id="trk_surto", play_count=52, rank_position=1))
        db.add(TopTwoHundred(user_id=veterano.id, mes_referencia="2026-10", spotify_track_id="trk_surto", play_count=2, rank_position=5))
        db.add(TopTwoHundred(user_id=veterano.id, mes_referencia="2026-08", spotify_track_id="trk_sem_album", play_count=9, rank_position=3))

        # Dezembro aberto no MonthlyHistory (somado em tempo real)
        for j in range(10):
            db.add(MonthlyHistory(
                user_id=veterano.id,
                spotify_track_id="trk_top1",
                played_at=datetime(2026, 12, 10, 12, j, tzinfo=timezone.utc),
            ))
        db.add(MonthlyHistory(
            user_id=veterano.id,
            spotify_track_id="trk_fiel",
            played_at=datetime(2026, 12, 11, 12, 0, tzinfo=timezone.utc),
        ))

        # 2) AGOSTO: entrou em agosto (ignora 2025-12)
        for mes in ["2026-08", "2026-09", "2026-10", "2026-11"]:
            db.add(MinutesListened(user_id=agosto.id, mes_referencia=mes, total_minutes=800, total_unique_artists=20))
            db.add(TopTwoHundred(user_id=agosto.id, mes_referencia=mes, spotify_track_id="trk_top2", play_count=12, rank_position=1))
            db.add(MonthlyTopArtist(user_id=agosto.id, mes_referencia=mes, artist_spotify_id="Artista Beta", artist_name="Artista Beta", minutes_listened=500, rank_position=1))
        db.add(MinutesListened(user_id=agosto.id, mes_referencia="2025-12", total_minutes=500, total_unique_artists=10))
        db.add(TopTwoHundred(user_id=agosto.id, mes_referencia="2025-12", spotify_track_id="trk_top1", play_count=99, rank_position=1))
        db.add(MonthlyHistory(
            user_id=agosto.id,
            spotify_track_id="trk_top2",
            played_at=datetime(2026, 12, 3, 18, 0, tzinfo=timezone.utc),
        ))

        # 3) NOVATO: apenas 1 mês (Dezembro em aberto)
        db.add(MonthlyHistory(
            user_id=novato.id,
            spotify_track_id="trk_top3",
            played_at=datetime(2026, 12, 5, 18, 0, tzinfo=timezone.utc),
        ))

        # 4) DUPLICADO: Dezembro JÁ fechado + lixo residual no MonthlyHistory para 2026-12 + 210 faixas
        db.add(MinutesListened(user_id=duplicado.id, mes_referencia="2026-12", total_minutes=900, total_unique_artists=15))
        db.add(MonthlyTopArtist(user_id=duplicado.id, mes_referencia="2026-12", artist_spotify_id="Artista Alfa", artist_name="Artista Alfa", minutes_listened=500, rank_position=1))
        for i in range(1, 211):
            db.add(TopTwoHundred(
                user_id=duplicado.id,
                mes_referencia="2026-12",
                spotify_track_id=f"bulk_{i:03d}",
                play_count=300 - i,
                rank_position=min(200, i),
            ))
        # Lixo residual de dezembro que NÃO pode duplicar os minutos nem os plays
        for k in range(5):
            db.add(MonthlyHistory(
                user_id=duplicado.id,
                spotify_track_id="bulk_001",
                played_at=datetime(2026, 12, 2, 14, k, tzinfo=timezone.utc),
            ))

        db.commit()

    def override_db():
        with Session() as db:
            yield db

    app = FastAPI()
    app.include_router(wrapped.router, prefix="/api/v1/wrapped")
    app.dependency_overrides[get_db] = override_db

    with TestClient(app) as client:
        yield client, monkeypatch, Session

    engine.dispose()


def auth_headers(email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {criar_token_jwt({'sub': email})}"}


# ===========================================================================
# FASE 1: Status & Feature Flag
# ===========================================================================

def test_status_requer_autenticacao(wrapped_lab):
    client, _, _ = wrapped_lab
    assert client.get("/api/v1/wrapped/2026/status").status_code == 401
    assert client.get("/api/v1/wrapped/2026").status_code == 401
    assert client.get("/api/v1/wrapped/2026/top200").status_code == 401


def test_status_teaser_veterano_com_dezembro_aberto(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("veterano@test.com"))
    assert r.status_code == 200
    assert r.json() == {
        "year": 2026,
        "stage": "TEASER",
        "release_label": "Antes da virada do ano",
        "eligible": True,
        "first_month": "2026-05",
        "active_months_count": 8,
    }


def test_status_ignora_anos_anteriores_e_nao_duplica_mes(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("agosto@test.com"))
    assert r.status_code == 200
    data = r.json()
    assert data["eligible"] is True
    assert data["first_month"] == "2026-08"
    assert data["active_months_count"] == 5


def test_status_usuario_novato_e_sem_historico(wrapped_lab):
    client, _, _ = wrapped_lab
    r_novato = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("novato@test.com"))
    assert r_novato.status_code == 200
    assert r_novato.json()["eligible"] is True
    assert r_novato.json()["first_month"] == "2026-12"
    assert r_novato.json()["active_months_count"] == 1

    r_vazio = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("vazio@test.com"))
    assert r_vazio.status_code == 200
    assert r_vazio.json() == {
        "year": 2026,
        "stage": "TEASER",
        "release_label": "Antes da virada do ano",
        "eligible": False,
        "first_month": None,
        "active_months_count": 0,
    }


@pytest.mark.parametrize("raw_stage,expected_stage,expected_label", [
    ("OFF", "OFF", ""),
    ("off", "OFF", ""),
    ("LIVE", "LIVE", "Disponível agora"),
    ("invalid", "OFF", ""),
])
def test_status_respeita_feature_flag_stage(wrapped_lab, raw_stage, expected_stage, expected_label):
    client, monkeypatch, _ = wrapped_lab
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_STAGE", raw_stage)
    r = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("veterano@test.com"))
    assert r.status_code == 200
    assert r.json()["stage"] == expected_stage
    assert r.json()["release_label"] == expected_label


# ===========================================================================
# FASE 2: Motor Analítico, Top 200, Casos de Borda & Preview de Áudio
# ===========================================================================

def test_wrapped_veterano_maio_a_dezembro_completo(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026", headers=auth_headers("veterano@test.com"))
    assert r.status_code == 200
    data = r.json()

    assert data["eligible"] is True
    assert data["user"]["display_name"] == "Veterano"

    # Jornada dinâmica Mai -> Dez (8 meses)
    journey = data["journey"]
    assert journey["first_month"] == "2026-05"
    assert journey["last_month"] == "2026-12"
    assert journey["active_months_count"] == 8
    assert journey["period_badge"] == "MAI → DEZ"
    assert journey["is_newcomer"] is False
    assert "Maio" in journey["intro_headline"]

    # Imersão soma os 7 meses fechados + Dezembro (10*4min + 1*3.5min = 43 min)
    immersion = data["immersion"]
    assert len(immersion["monthly_series"]) == 8
    assert immersion["peak_month"]["mes"] == "2026-08"
    assert immersion["peak_month"]["label"] == "Agosto"
    assert immersion["peak_month"]["minutes"] == 2000
    assert immersion["monthly_series"][-1]["mes"] == "2026-12"
    assert immersion["monthly_series"][-1]["minutes"] == 43

    # Eras cronológicas com 8 meses
    assert [e["mes"] for e in data["eras"]] == [
        "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"
    ]
    assert data["eras"][0]["top_artist"]["image_url"] == "https://genius/alfa_hd.jpg"

    # Top Artistas: Alfa tem retrato HD do Genius e Gama usa fallback de capa
    top_artists = data["top_artists"]
    assert top_artists[0]["name"] == "Artista Alfa"
    assert top_artists[0]["image_url"] == "https://genius/alfa_hd.jpg"
    assert top_artists[0]["months_in_top15"] == 8
    assert sum(a["dominance_pct"] for a in top_artists) > 90
    gama = next(a for a in top_artists if a["name"] == "Artista Gama")
    assert gama["image_url"] in ("https://fallback/gama.jpg", "https://img/gama.jpg")

    # Quiz embaralhado com 3 opções reais e resposta correta igual ao Top 1
    quiz = data["artist_quiz"]
    assert len(quiz["options"]) == 3
    assert quiz["correct_artist_name"] == top_artists[0]["name"]
    assert any(opt["name"] == quiz["correct_artist_name"] for opt in quiz["options"])

    # Top Tracks: trk_top1 soma 5*16 + 10 (Dez) = 90 plays em 6 meses!
    top1 = data["top_tracks"][0]
    assert top1["spotify_id"] == "trk_top1"
    assert top1["total_plays"] == 90
    assert top1["months_present"] == 6

    # Prêmios especiais: Fiel Escudeira (8 meses) e Surto Relâmpago (52/54 em Setembro)
    awards = data["special_awards"]
    assert awards["faithful_track"]["spotify_id"] == "trk_fiel"
    assert awards["faithful_track"]["months_present"] == 8
    assert awards["flash_obsession"]["spotify_id"] == "trk_surto"
    assert awards["flash_obsession"]["peak_month_label"] == "Setembro"
    assert awards["flash_obsession"]["peak_month_plays"] == 52

    # Top Álbuns ignora None (trk_sem_album) e agrupa Álbum Ouro (trk_top1 + trk_fiel)
    albums = data["top_albums"]
    assert all(a["album_name"] for a in albums)
    assert albums[0]["album_name"] == "Álbum Ouro"
    assert albums[0]["unique_tracks_played"] == 2
    assert albums[0]["total_plays"] == 90 + (7 * 6 + 1)

    # Trilha sonora não dá spoiler da #1 na abertura
    plan = data["soundtrack_plan"]
    assert plan["top_track_id"] == "trk_top1"
    assert plan["immersion_track_id"] != "trk_top1"
    assert plan["finale_track_id"] != "trk_top1"


def test_wrapped_usuario_agosto_nao_inclui_2025_nem_meses_vazios(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026", headers=auth_headers("agosto@test.com"))
    assert r.status_code == 200
    data = r.json()

    assert data["journey"]["first_month"] == "2026-08"
    assert data["journey"]["period_badge"] == "AGO → DEZ"
    assert data["journey"]["active_months_count"] == 5
    assert [e["mes"] for e in data["eras"]] == [
        "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"
    ]
    # trk_top1 de 2025-12 não pode contaminar 2026
    assert data["top_tracks"][0]["spotify_id"] == "trk_top2"
    assert data["top_tracks"][0]["total_plays"] == 49


def test_wrapped_novato_um_mes_sem_divisao_por_zero(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026", headers=auth_headers("novato@test.com"))
    assert r.status_code == 200
    data = r.json()

    assert data["eligible"] is True
    assert data["journey"]["is_newcomer"] is True
    assert data["journey"]["period_badge"] == "DEZ"
    assert "Dezembro" in data["journey"]["intro_headline"]
    assert data["special_awards"]["faithful_track"] is None
    assert data["special_awards"]["flash_obsession"] is None
    assert data["top_tracks"][0]["spotify_id"] == "trk_top3"
    assert data["archetype"]["id"] in {"monogamous", "curator", "explorer", "marathoner", "replay_addict", "chameleon"}


def test_wrapped_sem_historico_retorna_elegante_sem_500(wrapped_lab):
    client, _, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026", headers=auth_headers("vazio@test.com"))
    assert r.status_code == 200
    data = r.json()
    assert data["eligible"] is False
    assert data["journey"]["active_months_count"] == 0
    assert data["immersion"]["total_minutes"] == 0
    assert data["eras"] == []
    assert data["top_tracks"] == []
    assert data["top_artists"] == []
    assert data["archetype"]["id"] == "curator"

    r_top200 = client.get("/api/v1/wrapped/2026/top200", headers=auth_headers("vazio@test.com"))
    assert r_top200.status_code == 200
    assert r_top200.json()["total_tracks"] == 0
    assert r_top200.json()["tracks"] == []


def test_top200_ordenacao_estrita_e_protecao_contra_duplicacao(wrapped_lab):
    client, _, _ = wrapped_lab

    # Dezembro já está fechado em 900 min; MonthlyHistory residual NÃO pode somar em cima
    r_wrapped = client.get("/api/v1/wrapped/2026", headers=auth_headers("duplicado@test.com"))
    assert r_wrapped.status_code == 200
    assert r_wrapped.json()["immersion"]["total_minutes"] == 900

    r_t200 = client.get("/api/v1/wrapped/2026/top200", headers=auth_headers("duplicado@test.com"))
    assert r_t200.status_code == 200
    payload = r_t200.json()
    assert payload["total_tracks"] == 200
    assert len(payload["tracks"]) == 200

    # bulk_001 tem 299 plays em TopTwoHundred; os 5 plays residuais no MonthlyHistory não podem virar 304!
    assert payload["tracks"][0]["spotify_id"] == "bulk_001"
    assert payload["tracks"][0]["total_plays"] == 299
    assert payload["tracks"][0]["rank"] == 1
    assert payload["tracks"][-1]["rank"] == 200

    # Verifica ordem estritamente decrescente de plays
    plays = [t["total_plays"] for t in payload["tracks"]]
    assert plays == sorted(plays, reverse=True)


def test_arquetipos_regras_objetivas(wrapped_lab):
    client, _, Session = wrapped_lab
    with Session() as db:
        u_mono = User(spotify_id="mono", email="mono@test.com", access_token="t", display_name="Mono")
        u_rep = User(spotify_id="rep", email="rep@test.com", access_token="t", display_name="Replay")
        u_exp = User(spotify_id="exp", email="exp@test.com", access_token="t", display_name="Explorer")
        u_mar = User(spotify_id="mar", email="mar@test.com", access_token="t", display_name="Marathoner")
        db.add_all([u_mono, u_rep, u_exp, u_mar])
        db.commit()

        # Monogâmico: Top 1 artista >= 28% do Top 15
        db.add(MinutesListened(user_id=u_mono.id, mes_referencia="2026-06", total_minutes=1000, total_unique_artists=15))
        db.add(MonthlyTopArtist(user_id=u_mono.id, mes_referencia="2026-06", artist_spotify_id="A", artist_name="A", minutes_listened=400, rank_position=1))
        db.add(MonthlyTopArtist(user_id=u_mono.id, mes_referencia="2026-06", artist_spotify_id="B", artist_name="B", minutes_listened=600, rank_position=2))
        db.add(TopTwoHundred(user_id=u_mono.id, mes_referencia="2026-06", spotify_track_id="trk_top1", play_count=10, rank_position=1))

        # Viciado em Replay: Top 1 música >= 45 plays (com Top 1 artista < 28%)
        db.add(MinutesListened(user_id=u_rep.id, mes_referencia="2026-07", total_minutes=1500, total_unique_artists=30))
        for idx, art in enumerate(["A1", "A2", "A3", "A4", "A5"], start=1):
            db.add(MonthlyTopArtist(user_id=u_rep.id, mes_referencia="2026-07", artist_spotify_id=art, artist_name=art, minutes_listened=200, rank_position=idx))
        db.add(TopTwoHundred(user_id=u_rep.id, mes_referencia="2026-07", spotify_track_id="trk_top1", play_count=50, rank_position=1))

        # Explorador Infinito: >= 60 artistas únicos/mês
        db.add(MinutesListened(user_id=u_exp.id, mes_referencia="2026-07", total_minutes=1500, total_unique_artists=75))
        for idx, art in enumerate(["E1", "E2", "E3", "E4", "E5"], start=1):
            db.add(MonthlyTopArtist(user_id=u_exp.id, mes_referencia="2026-07", artist_spotify_id=art, artist_name=art, minutes_listened=200, rank_position=idx))
        db.add(TopTwoHundred(user_id=u_exp.id, mes_referencia="2026-07", spotify_track_id="trk_top2", play_count=12, rank_position=1))

        # Maratonista Sonoro: >= 3000 min/mês
        db.add(MinutesListened(user_id=u_mar.id, mes_referencia="2026-07", total_minutes=3500, total_unique_artists=25))
        for idx, art in enumerate(["M1", "M2", "M3", "M4", "M5"], start=1):
            db.add(MonthlyTopArtist(user_id=u_mar.id, mes_referencia="2026-07", artist_spotify_id=art, artist_name=art, minutes_listened=200, rank_position=idx))
        db.add(TopTwoHundred(user_id=u_mar.id, mes_referencia="2026-07", spotify_track_id="trk_top3", play_count=15, rank_position=1))
        db.commit()

    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("mono@test.com")).json()["archetype"]["id"] == "monogamous"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("rep@test.com")).json()["archetype"]["id"] == "replay_addict"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("exp@test.com")).json()["archetype"]["id"] == "explorer"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("mar@test.com")).json()["archetype"]["id"] == "marathoner"


def test_preview_audio_deezer_com_cache_e_fallback_de_erro(wrapped_lab, monkeypatch):
    client, _, _ = wrapped_lab
    chamadas = []

    class FakeResponse:
        def __init__(self, payload):
            self._payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def get(self, url, params=None):
            chamadas.append(params["q"])
            if "Daft Punk" in params["q"]:
                return FakeResponse({"data": [{"preview": "https://cdn-preview.deezer.com/daft.mp3"}]})
            raise httpx.ReadTimeout("timeout simulado")

    monkeypatch.setattr("app.services.preview_audio_service.httpx.AsyncClient", FakeAsyncClient)

    r1 = client.get(
        "/api/v1/wrapped/preview-audio",
        params={"artist": "Daft Punk", "track": "Instant Crush"},
        headers=auth_headers("veterano@test.com"),
    )
    assert r1.status_code == 200
    assert r1.json() == {
        "artist": "Daft Punk",
        "track": "Instant Crush",
        "preview_url": "https://cdn-preview.deezer.com/daft.mp3",
        "source": "deezer",
        "cached": False,
    }

    # Segunda chamada deve vir do cache sem bater no Deezer novamente
    r2 = client.get(
        "/api/v1/wrapped/preview-audio",
        params={"artist": "daft punk", "track": "instant crush"},
        headers=auth_headers("veterano@test.com"),
    )
    assert r2.status_code == 200
    assert r2.json()["cached"] is True
    assert r2.json()["preview_url"] == "https://cdn-preview.deezer.com/daft.mp3"
    assert len(chamadas) == 1

    # Erro/timeout externo não deve derrubar a rota (retorna preview_url=None)
    r_err = client.get(
        "/api/v1/wrapped/preview-audio",
        params={"artist": "Timeout", "track": "Song"},
        headers=auth_headers("veterano@test.com"),
    )
    assert r_err.status_code == 200
    assert r_err.json()["preview_url"] is None


def test_allowlist_acesso_antecipado_restringe_live_para_usuario_autorizado(wrapped_lab, monkeypatch):
    client, _, Session = wrapped_lab
    with Session() as db:
        db.add(User(
            spotify_id="athos_sp_id",
            email="athos-danilo@outlook.com",
            access_token="tok",
            display_name="Athos",
        ))
        db.commit()

    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_STAGE", "LIVE")
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_ALLOWED_USERS", "Athos-Danilo@Outlook.com")

    # Usuário autorizado vê LIVE e acessa todas as rotas
    r_status_ok = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("athos-danilo@outlook.com"))
    assert r_status_ok.status_code == 200
    assert r_status_ok.json()["stage"] == "LIVE"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("athos-danilo@outlook.com")).status_code == 200
    assert client.get("/api/v1/wrapped/2026/top200", headers=auth_headers("athos-danilo@outlook.com")).status_code == 200

    # Outros usuários continuam vendo TEASER no status e recebem 403 nas rotas completas
    r_status_other = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("veterano@test.com"))
    assert r_status_other.status_code == 200
    assert r_status_other.json()["stage"] == "TEASER"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("veterano@test.com")).status_code == 403
    assert client.get("/api/v1/wrapped/2026/top200", headers=auth_headers("veterano@test.com")).status_code == 403
    assert client.get(
        "/api/v1/wrapped/preview-audio",
        params={"artist": "A", "track": "B"},
        headers=auth_headers("veterano@test.com"),
    ).status_code == 403

    # Ao limpar WRAPPED_2026_ALLOWED_USERS, todos recebem LIVE e acesso total
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_ALLOWED_USERS", "")
    assert client.get("/api/v1/wrapped/2026/status", headers=auth_headers("veterano@test.com")).json()["stage"] == "LIVE"
    assert client.get("/api/v1/wrapped/2026", headers=auth_headers("veterano@test.com")).status_code == 200

