from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List

# Agent Schemas
class AgentBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = False

class AgentCreate(AgentBase):
    pass

class AgentOut(AgentBase):
    id: UUID
    user_id: UUID
    slug: str
    created_at: datetime
    model_config: ConfigDict = ConfigDict(from_attributes=True)

# Knowledge Schemas
class KnowledgeSourceOut(BaseModel):
    id: UUID
    file_path: str
    file_type: str
    status: str
    created_at: datetime
    model_config: ConfigDict = ConfigDict(from_attributes=True)

# Model Schemas
class ModelConfigCreate(BaseModel):
    provider: str # ollama, openai, anthropic
    model: str
    api_key: Optional[str] = None # Plain text, to be encrypted

class ModelConfigOut(BaseModel):
    provider: str
    model: str
    # encyrpted_api_key is not returned
    created_at: datetime
    model_config: ConfigDict = ConfigDict(from_attributes=True)

# Chat Schemas
class ChatRequest(BaseModel):
    message: str
    stream: bool = True

class ChatResponse(BaseModel):
    response: str
