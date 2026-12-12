import sys
import os
# Hack Sênior: Força o Python a enxergar a pasta 'backend' como a raiz do projeto
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from unittest.mock import AsyncMock, MagicMock, patch
from urllib.parse import parse_qs, urlparse
from sqlalchemy.pool import StaticPool

# Importações do seu projeto
from main import app
from app.core.database import Base, get_db
from app.models.user import User
from app.core.config import settings

# ========================================================================= #
# 1. O LABORATÓRIO (Banco de Dados Falso na Memória RAM)
# ========================================================================= #
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, 
    connect_args={"check_same_thread": False},
    poolclass=StaticPool 
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Cria as tabelas (O molde que você fez no user.py) nesse banco de mentirinha
Base.metadata.create_all(bind=engine)

# ========================================================================= #
# 2. SEQUESTRANDO O PORTEIRO (Sobrescrita de Dependência)
# ========================================================================= #
def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

callback_origin = urlparse(settings.SPOTIFY_REDIRECT_URI)
client = TestClient(app, base_url=f"{callback_origin.scheme}://{callback_origin.netloc}")

# 🚨 A MÁGICA DO ISOLAMENTO
@pytest.fixture(autouse=True)
def isolamento_de_banco():
    # Antes do teste começar: Força o app a usar o banco deste arquivo
    app.dependency_overrides[get_db] = override_get_db
    yield
    # Depois que o teste termina: Limpa a conexão para não vazar pro próximo arquivo!
    app.dependency_overrides.clear()

# ========================================================================= #
# --- TESTE 1: O REDIRECIONAMENTO DE LOGIN
# ========================================================================= #
def test_login_spotify_redireciona_corretamente():
    # Dispara um GET na sua rota, mas pede pro robô NÃO seguir o redirecionamento
    response = client.get("/api/v1/auth/login", follow_redirects=False)
    
    # O FastAPI usa o status 307 para RedirectResponse
    assert response.status_code == 307
    
    # A URL do Spotify tem que estar no cabeçalho "location"
    assert "accounts.spotify.com" in response.headers["location"]
    assert "client_id" in response.headers["location"]

# ========================================================================= #
# --- TESTE 2: O CALLBACK E A CRIAÇÃO DO USUÁRIO (A Mágica do Mock)
# ========================================================================= #
@patch("app.api.v1.endpoints.auth.requests.post")
@patch("app.api.v1.endpoints.auth.requests.get")
def test_callback_spotify_cria_usuario_novo(mock_get, mock_post):
    
    # 1. Falsificando a resposta do POST (A troca do Código pelo Token)
    mock_post.return_value.json.return_value = {
        "access_token": "token_super_secreto_123",
        "refresh_token": "refresh_infinito_456"
    }
    
    # 2. Falsificando a resposta do GET (A busca do Perfil do Spotify)
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {
        "id": "spotify_id_do_athos",
        "display_name": "Athos Sênior",
        "email": "athos@tunify.com"
    }

    # 3. Ação: O robô bate na rota. 
    # 🚨 ADICIONADO: follow_redirects=False para o robô não tentar abrir o Angular de verdade
    login = client.get("/api/v1/auth/login", follow_redirects=False)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    response = client.get(f"/api/v1/auth/callback?code=codigo_falso_de_retorno&state={state}", follow_redirects=False)

    # 4. Verificação da Resposta da API
    # 🚨 MUDOU: Agora esperamos um 302 (Redirecionamento) em vez de 200
    assert response.status_code == 302
    # 🚨 MUDOU: Verificamos se o Python mandou a gente pra URL do Angular com os dados!
    assert "localhost:4200/callback" in response.headers["location"]

    # 5. A PROVA DE FOGO: O usuário REALMENTE foi salvo no banco de dados falso?
    db = TestingSessionLocal()
    user_no_banco = db.query(User).filter(User.email == "athos@tunify.com").first()
    
    assert user_no_banco is not None
    assert user_no_banco.spotify_id == "spotify_id_do_athos"
    assert user_no_banco.access_token == "token_super_secreto_123"
    db.close()
    
# ========================================================================= #
# --- TESTE 3: O CALLBACK ATUALIZANDO UM USUÁRIO EXISTENTE
# ========================================================================= #
@patch("app.api.v1.endpoints.auth.requests.post")
@patch("app.api.v1.endpoints.auth.requests.get")
def test_callback_spotify_atualiza_usuario_existente(mock_get, mock_post):
    
    # 1. PREPARANDO O TERRENO: Criamos um usuário com tokens velhos no banco falso
    db = TestingSessionLocal()
    usuario_antigo = User(
        spotify_id="spotify_id_de_athos", # O mesmo ID que o mock vai devolver
        display_name="Athos Danilo",
        email="athosdanilo@tunify.com",
        access_token="token_velho_expirado",
        refresh_token="refresh_velho"
    )
    db.add(usuario_antigo)
    db.commit()
    db.close()

    # 2. Falsificando a resposta do POST (O Spotify mandando os tokens NOVOS)
    mock_post.return_value.json.return_value = {
        "access_token": "NOVO_TOKEN_BRILHANTE_789",
        "refresh_token": "NOVO_REFRESH_000"
    }

    # 3. Falsificando a resposta do GET (O ID é o mesmo, mas o nome de exibição mudou)
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {
        "id": "spotify_id_de_athos",
        "display_name": "Athos Sênior Atualizado", 
        "email": "athosdanilo@tunify.com"
    }

    # 4. Ação: O robô bate na rota simulando o retorno do login
    # 🚨 ADICIONADO: follow_redirects=False
    login = client.get("/api/v1/auth/login", follow_redirects=False)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    response = client.get(f"/api/v1/auth/callback?code=codigo_falso_de_retorno&state={state}", follow_redirects=False)

    # 5. Verificações da Resposta da API
    # 🚨 MUDOU: Agora esperamos um 302
    assert response.status_code == 302
    # 🚨 MUDOU: O Python tem que jogar pra essa URL
    assert "localhost:4200/callback" in response.headers["location"]

    # 6. A PROVA DE FOGO: O banco atualizou mesmo e NÃO duplicou o usuário?
    db = TestingSessionLocal()
    usuarios_no_banco = db.query(User).filter(User.spotify_id == "spotify_id_de_athos").all()
    
    # A lista só pode ter 1 usuário com esse ID (prova de que não criou duplicata)
    assert len(usuarios_no_banco) == 1
    
    # O token velho sumiu e o novo assumiu o lugar?
    usuario_atualizado = usuarios_no_banco[0]
    assert usuario_atualizado.access_token == "NOVO_TOKEN_BRILHANTE_789"
    assert usuario_atualizado.display_name == "Athos Sênior Atualizado"
    
    db.close()


# ========================================================================= #
# --- TESTE 4: PERSONAL TIER (SPOTIFY OMITE E-MAIL PARA USUÁRIO EXISTENTE)
# ========================================================================= #
@patch("app.api.v1.endpoints.auth.requests.post")
@patch("app.api.v1.endpoints.auth.requests.get")
def test_callback_personal_tier_preserva_email_de_usuario_existente(mock_get, mock_post):
    db = TestingSessionLocal()
    db.add(User(
        spotify_id="spotify_id_legado",
        display_name="Usuário Legado",
        email="legado@tunify.com",
        access_token="token_antigo",
        refresh_token="refresh_antigo",
    ))
    db.commit()
    db.close()

    mock_post.return_value.json.return_value = {
        "access_token": "token_novo_personal",
        "refresh_token": "refresh_novo_personal",
    }
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {
        "id": "spotify_id_legado",
        "display_name": "Usuário Legado Atualizado",
        "images": [{"url": "https://i.scdn.co/image/legado"}],
    }

    login = client.get("/api/v1/auth/login", follow_redirects=False)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    response = client.get(f"/api/v1/auth/callback?code=code_ok&state={state}", follow_redirects=False)

    assert response.status_code == 302
    fragment = parse_qs(urlparse(response.headers["location"]).fragment)
    assert fragment["email"] == ["legado@tunify.com"]

    db = TestingSessionLocal()
    user_db = db.query(User).filter(User.spotify_id == "spotify_id_legado").one()
    assert user_db.email == "legado@tunify.com"
    assert user_db.access_token == "token_novo_personal"
    db.close()

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {fragment['jwt'][0]}"})
    assert me.status_code == 200
    assert me.json()["email"] == "legado@tunify.com"
    assert me.json()["spotify_id"] == "spotify_id_legado"


# ========================================================================= #
# --- TESTE 5: PERSONAL TIER (NOVO USUÁRIO SEM E-MAIL NO SPOTIFY)
# ========================================================================= #
@patch("app.api.v1.endpoints.auth.requests.post")
@patch("app.api.v1.endpoints.auth.requests.get")
def test_callback_personal_tier_cria_novo_usuario_sem_email_e_autentica_rotas(mock_get, mock_post):
    mock_post.return_value.json.return_value = {
        "access_token": "token_sem_email",
        "refresh_token": "refresh_sem_email",
    }
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {
        "id": "31personaluser",
        "display_name": "Novo Usuário Personal",
    }

    login = client.get("/api/v1/auth/login", follow_redirects=False)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    response = client.get(f"/api/v1/auth/callback?code=code_ok&state={state}", follow_redirects=False)

    assert response.status_code == 302
    fragment = parse_qs(urlparse(response.headers["location"]).fragment)
    assert fragment["email"] == ["31personaluser"]
    jwt_token = fragment["jwt"][0]
    auth_headers = {"Authorization": f"Bearer {jwt_token}"}

    db = TestingSessionLocal()
    user_db = db.query(User).filter(User.spotify_id == "31personaluser").one()
    assert user_db.email is None
    db.close()

    me = client.get("/api/v1/auth/me", headers=auth_headers)
    assert me.status_code == 200
    assert me.json()["spotify_id"] == "31personaluser"

    assert client.get("/api/v1/sync/conexoes", headers=auth_headers).status_code == 200
    assert client.get("/api/v1/dashboard/minutos/31personaluser").status_code == 200
    assert client.get("/api/v1/history/daily-minutes/31personaluser").status_code == 200
    assert client.get("/api/v1/spotify/top-mensal/31personaluser").status_code == 200
    assert client.get("/api/v1/selos/vitrine/31personaluser").status_code == 200

    # Não permite vincular e-mail já pertencente a outro usuário
    conflito = client.post(
        "/api/v1/auth/local/cadastrar-senha",
        headers=auth_headers,
        json={"email": "athos@tunify.com", "nova_senha": "minha_senha_segura"},
    )
    assert conflito.status_code == 409

    # Usuário sem e-mail pode vincular o próprio e-mail ao configurar senha local
    vincular = client.post(
        "/api/v1/auth/local/cadastrar-senha",
        headers=auth_headers,
        json={"email": "personal@tunify.com", "nova_senha": "minha_senha_segura"},
    )
    assert vincular.status_code == 200


@patch("app.api.v1.endpoints.auth.requests.post")
@patch("app.api.v1.endpoints.auth.requests.get")
def test_callback_sem_spotify_id_retorna_400(mock_get, mock_post):
    mock_post.return_value.json.return_value = {"access_token": "tok"}
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {"display_name": "Sem ID"}

    login = client.get("/api/v1/auth/login", follow_redirects=False)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    response = client.get(f"/api/v1/auth/callback?code=code_ok&state={state}", follow_redirects=False)
    assert response.status_code == 400


def test_resumo_perfil_tolera_personal_tier_sem_product_e_403_following():
    db = TestingSessionLocal()
    db.add(User(
        spotify_id="31personal_profile",
        display_name="Perfil Personal",
        email=None,
        access_token="token_ok",
        refresh_token="refresh_ok",
    ))
    db.commit()
    db.close()

    resp_me = MagicMock(status_code=200)
    resp_me.json.return_value = {"id": "31personal_profile", "display_name": "Perfil Personal", "followers": None}
    resp_following = MagicMock(status_code=403)
    resp_playlists = MagicMock(status_code=200)
    resp_playlists.json.return_value = {"total": 4}

    async_client = MagicMock()
    async_client.__aenter__ = AsyncMock(return_value=async_client)
    async_client.__aexit__ = AsyncMock(return_value=False)
    async_client.get = AsyncMock(side_effect=[resp_me, resp_following, resp_playlists])

    with patch("app.api.v1.endpoints.spotify.httpx.AsyncClient", return_value=async_client):
        res = client.get("/api/v1/spotify/playlists/31personal_profile")

    assert res.status_code == 200
    data = res.json()
    assert data["tipo_conta"] == "PERSONAL"
    assert data["seguidores"] == 0
    assert data["seguindo"] == 0
    assert data["total_playlists"] == 4
