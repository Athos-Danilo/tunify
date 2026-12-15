# Biblioteca nativa do Python para interagir com o sistema operacional (caminhos de pastas, variáveis).
import os

# Ferramenta para ler o nosso arquivo secreto '.env' e jogar as variáveis na memória do computador.
from dotenv import load_dotenv

# ======> Carregar o .env.
# 1) Calcula o caminho exato onde o arquivo .env está escondido;
# 2) O comando sobe 3 níveis de pastas (core -> app -> backend) para achá-lo;
# 3) Carrega tudo que está lá dentro para o Python usar.
# ------------------------------------------------------------------------------ #
env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), '.env')
load_dotenv(env_path)


# ======> Defini as Configurações Globais.
# 1) Cria uma classe que vai segurar todas as chaves como se fossem propriedades;
# 2) Puxa cada variável de ambiente (os.getenv) e guarda na respectiva gaveta;
# 3) Cria um sistema de "Trava de Segurança" (check_setup) para não ligar o servidor faltando chave.
# ---------------------------------------------------------------------------------------------------- #
class Settings:
    PROJECT_NAME: str = "Tunify"
    
    # Chaves de acesso da API do Spotify.
    SPOTIFY_CLIENT_ID: str = os.getenv("SPOTIFY_CLIENT_ID")
    SPOTIFY_CLIENT_SECRET: str = os.getenv("SPOTIFY_CLIENT_SECRET")
    SPOTIFY_REDIRECT_URI: str = os.getenv("SPOTIFY_REDIRECT_URI")
    
    # Chave de acesso da API do Genius.
    GENIUS_ACCESS_TOKEN: str = os.getenv("GENIUS_ACCESS_TOKEN")
    
    # Chave de conexão com o Banco de Dados PostgreSQL.
    DATABASE_URL: str = os.getenv("DATABASE_URL")
    
    # Chave de conexão com o MongoDB
    MONGO_URI: str = os.getenv("MONGO_URI")
    
    # URL do Microserviço em Go
    GO_MICROSERVICE_URL: str = os.getenv("GO_MICROSERVICE_URL", "http://localhost:8080")

    # Feature flag de campanha do Tunify Wrapped 2026 ("OFF" | "TEASER" | "LIVE")
    WRAPPED_2026_STAGE: str = os.getenv("WRAPPED_2026_STAGE", "TEASER")

    # Lista opcional (email ou spotify_id separados por vírgula) para liberar acesso antecipado apenas a testadores
    WRAPPED_2026_ALLOWED_USERS: str = os.getenv("WRAPPED_2026_ALLOWED_USERS", "")

    # Função que verifica se o arquivo .env foi lido corretamente.
    def check_setup(self):
        print("[INFO] Verificando as chaves de segurança do sistema...")
        
        # Se a chave do Spotify estiver vazia, trava tudo e avisa no terminal.
        if not self.SPOTIFY_CLIENT_ID:
            print("[ERRO CRÍTICO] SPOTIFY_CLIENT_ID não encontrado no arquivo .env!")
            raise ValueError("ERRO: O servidor não pode ligar sem a chave do Spotify.")
            
        # Se a chave do Genius estiver vazia, avisa no terminal.
        if not self.GENIUS_ACCESS_TOKEN:
            print("[ERRO CRÍTICO] GENIUS_ACCESS_TOKEN não encontrado no arquivo .env!")
            raise ValueError("ERRO: O servidor não pode ligar sem a chave do Genius.")
            
        # Se a chave do banco estiver vazia, trava tudo e avisa no terminal.
        if not self.DATABASE_URL:
            print("[ERRO CRÍTICO] DATABASE_URL não encontrada no arquivo .env!")
            raise ValueError("ERRO: O servidor não pode ligar sem o caminho do PostgreSQL.")
            
        if not self.MONGO_URI:
            print("[ERRO CRÍTICO] MONGO_URI não encontrada no arquivo .env!")
            raise ValueError("ERRO: O servidor não pode ligar sem o caminho do MongoDB.")
            
        print("[SUCESSO] Cofre de chaves validado com sucesso!")


# Instancia a classe para podermos importar apenas a palavra 'settings' em outros arquivos.
settings = Settings()

# Roda a verificação de segurança automaticamente assim que esse arquivo é lido pelo FastAPI.
settings.check_setup()