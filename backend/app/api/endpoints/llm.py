from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
from app.core.config import get_settings
import requests

router = APIRouter()
settings = get_settings()

class OllamaModel(BaseModel):
    name: str

class OllamaModelListResponse(BaseModel):
    models: List[OllamaModel]

@router.get("/ollama", response_model=OllamaModelListResponse)
def list_ollama_models():
    """
    Fetch available models from the local Ollama instance.
    """
    ollama_url = f"{settings.OLLAMA_BASE_URL}/api/tags"
    try:
        # Use sync requests for simplicity/robustness here
        response = requests.get(ollama_url, timeout=5.0)
        
        if response.status_code != 200:
            print(f"Ollama API Error: {response.status_code} - {response.text}")
            return {"models": []}
        
        data = response.json()
        models = [OllamaModel(name=m["name"]) for m in data.get("models", [])]
        return {"models": models}
            
    except Exception as e:
        print(f"Failed to fetch Ollama models: {e}")
        return {"models": []}
