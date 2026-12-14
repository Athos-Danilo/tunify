"""Testes isolados da Fase 1 do Tunify Wrapped 2026."""
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.endpoints import wrapped
from app.core.database import Base, get_db
from app.core.security import criar_token_jwt
from app.models.history import MinutesListened, MonthlyHistory, TopTwoHundred
from app.models.user import User


@pytest.fixture
def wrapped_lab(monkeypatch):
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_STAGE", "TEASER")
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
        ])
        db.commit()

        veterano = db.query(User).filter_by(spotify_id="veterano").one()
        agosto = db.query(User).filter_by(spotify_id="agosto").one()
        novato = db.query(User).filter_by(spotify_id="novato").one()

        # Veterano: meses fechados Mai..Nov + Dezembro na tabela quente
        for idx, mes in enumerate(["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"], start=1):
            db.add(MinutesListened(
                user_id=veterano.id,
                mes_referencia=mes,
                total_minutes=1000 + idx * 100,
                total_unique_artists=30,
            ))
        db.add(MonthlyHistory(
            user_id=veterano.id,
            spotify_track_id="trk1",
            played_at=datetime(2026, 12, 10, 15, 0, tzinfo=timezone.utc),
        ))

        # Agosto: entrou em agosto, tem meses fechados + TopTwoHundred de nov (sem duplicar)
        for mes in ["2026-08", "2026-09", "2026-10", "2026-11"]:
            db.add(MinutesListened(user_id=agosto.id, mes_referencia=mes, total_minutes=800, total_unique_artists=20))
        db.add(TopTwoHundred(
            user_id=agosto.id,
            mes_referencia="2026-11",
            spotify_track_id="trk2",
            play_count=12,
            rank_position=1,
        ))
        # Registro de 2025 não deve contar para 2026
        db.add(MinutesListened(user_id=agosto.id, mes_referencia="2025-12", total_minutes=500, total_unique_artists=10))

        # Novato: apenas dezembro em aberto (testa virada de mês UTC vs BRT: 2026-12-01T01:00Z = 2026-11-30 22:00 BRT -> Nov)
        db.add(MonthlyHistory(
            user_id=novato.id,
            spotify_track_id="trk3",
            played_at=datetime(2026, 12, 5, 18, 0, tzinfo=timezone.utc),
        ))
        db.commit()

    def override_db():
        with Session() as db:
            yield db

    app = FastAPI()
    app.include_router(wrapped.router, prefix="/api/v1/wrapped")
    app.dependency_overrides[get_db] = override_db

    with TestClient(app) as client:
        yield client, monkeypatch

    engine.dispose()


def auth_headers(email: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {criar_token_jwt({'sub': email})}"}


def test_status_requer_autenticacao(wrapped_lab):
    client, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026/status")
    assert r.status_code == 401


def test_status_teaser_veterano_com_dezembro_aberto(wrapped_lab):
    client, _ = wrapped_lab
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
    client, _ = wrapped_lab
    r = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("agosto@test.com"))
    assert r.status_code == 200
    data = r.json()
    assert data["eligible"] is True
    assert data["first_month"] == "2026-08"
    assert data["active_months_count"] == 4


def test_status_usuario_novato_e_sem_historico(wrapped_lab):
    client, _ = wrapped_lab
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
    client, monkeypatch = wrapped_lab
    monkeypatch.setattr(wrapped.settings, "WRAPPED_2026_STAGE", raw_stage)
    r = client.get("/api/v1/wrapped/2026/status", headers=auth_headers("veterano@test.com"))
    assert r.status_code == 200
    assert r.json()["stage"] == expected_stage
    assert r.json()["release_label"] == expected_label
