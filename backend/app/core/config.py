from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "Agentbase"
    
    # Supabase
    SUPABASE_URL: str
    SUPABASE_KEY: str
    
    # Encryption (for BYOK API Keys)
    ENCRYPTION_KEY: str  # e.g., Fernet key
    
    # Ollama
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    
    # Vector DB
    # We use LanceDB which is file-based/embedded, so no URL needed.

    class Config:
        case_sensitive = True
        env_file = ".env"

@lru_cache()
def get_settings():
    return Settings()
