import os
import tempfile
from pathlib import Path
from typing import Optional, Generator

from agno.agent import Agent
from agno.knowledge.combined import CombinedKnowledgeBase
from agno.knowledge.pdf import PDFKnowledgeBase
from agno.knowledge.text import TextKnowledgeBase
from agno.document.reader.pdf_reader import PDFReader
from agno.document.reader.text_reader import TextReader
from agno.models.ollama import Ollama
from agno.models.openai import OpenAIChat
from typing import Optional, Generator

from agno.agent import Agent
from agno.knowledge.combined import CombinedKnowledgeBase
from agno.knowledge.pdf import PDFKnowledgeBase
from agno.knowledge.text import TextKnowledgeBase
from agno.document.reader.pdf_reader import PDFReader
from agno.document.reader.text_reader import TextReader
from agno.document.base import Document
from agno.models.ollama import Ollama
from agno.models.openai import OpenAIChat
from agno.models.anthropic import Claude
from agno.vectordb.lancedb import LanceDb
from agno.vectordb.search import SearchType
from agno.embedder.fastembed import FastEmbedEmbedder
from agno.embedder.ollama import OllamaEmbedder

from app.database import get_supabase_client
from app.core.config import get_settings

settings = get_settings()

class CustomTextReader(TextReader):
    def read(self, file: Path) -> list[Document]:
        try:
            with open(file, "r", encoding="utf-8") as f:
                text = f.read()
        except Exception:
            # Fallback for encoding issues
            with open(file, "r", encoding="latin-1") as f:
                text = f.read()
        
        chunk_size = self.chunk_size
        chunks = []
        for i in range(0, len(text), chunk_size):
            chunk_text = text[i:i + chunk_size]
            chunks.append(Document(
                content=chunk_text,
                meta_data={"chunk": len(chunks) + 1, "chunk_size": len(chunk_text)}
            ))
        return chunks

def get_agent_model(provider: str, model_name: str, api_key: Optional[str] = None):
    if provider == "ollama":
        return Ollama(id=model_name, host=settings.OLLAMA_BASE_URL)
    elif provider == "openai":
        return OpenAIChat(id=model_name, api_key=api_key)
    elif provider == "anthropic":
        return Claude(id=model_name, api_key=api_key)
    elif provider == "openrouter":
        return OpenAIChat(
            id=model_name,
            api_key=api_key,
            base_url="https://openrouter.ai/api/v1",
        )
    else:
        raise ValueError(f"Unsupported provider: {provider}")

def build_knowledge_base(agent_id: str, supabase) -> Optional[CombinedKnowledgeBase]:
    # 1. Fetch list of files from DB
    sources_res = supabase.table("knowledge_sources").select("*").eq("agent_id", agent_id).eq("status", "ready").execute()
    files = sources_res.data
    
    if not files:
        return None
        
    knowledge_sources = []
    
    # 2. Download files to temp
    # We create a persistent temp dir for the agent or use a transient one? 
    # For performance, vector stores are persistent. 
    # But for "Master Build" we need to re-hydrate knowledge? 
    # Agno Knowledge objects with Qdrant handle the vector store.
    # If the collection exists in Qdrant, we don't need to re-ingest EVERY time if we persist it.
    
    # For now, we'll assume we re-build the object which connects to the existing collection.
    
    # We need to minimally download files if we are just connecting?
    # Agno `Knowledge` usually expects source files to exist if it needs to re-embed.
    # If using `vector_store`, we check if it's already populated.
    
    # Let's simplify: We download files to a temp dir to satisfy the `Knowledge` constructor 
    # if it validates paths, or just to serve as reference.
    
    temp_dir = Path(tempfile.gettempdir()) / "agentbase" / agent_id
    temp_dir.mkdir(parents=True, exist_ok=True)
    
    for file_record in files:
        file_path = file_record["file_path"] # "filename.ext" or full path?
        # Supabase Storage path: /agents/{agent_id}/knowledge/{file_path}
        storage_path = f"{agent_id}/knowledge/{file_path}"
        
        local_path = temp_dir / file_path
        
        # Download if not exists (caching for speed)
        if not local_path.exists():
            try:
                res = supabase.storage.from_("agent_knowledge").download(storage_path)
                with open(local_path, "wb") as f:
                    f.write(res)
            except Exception as e:
                print(f"Failed to download {storage_path}: {e}")
                continue
                
        if str(local_path).endswith(".pdf"):
            reader = PDFReader(chunk_size=1000)
            knowledge_sources.append(PDFKnowledgeBase(path=str(local_path), reader=reader))
        elif str(local_path).endswith(".md") or str(local_path).endswith(".txt"):
            reader = CustomTextReader(chunk_size=1000)
            print(f"DEBUG: Using CustomTextReader with size={reader.chunk_size}")
            knowledge_sources.append(TextKnowledgeBase(path=str(local_path), reader=reader))

    if not knowledge_sources:
        return None

    # Debug Config
    print(f"DEBUG: Knowledge Sources Count: {len(knowledge_sources)}")
    if knowledge_sources:
         print(f"DEBUG: Source 0 Reader Config: {knowledge_sources[0].reader.__dict__}")

    # 3. Setup LanceDB
    # We use a local persistent path for the database
    # Each agent can have its own table in the same DB or separate DBs.
    # Simple approach: One DB, table per agent.
    
    db_path = "/tmp/agentbase_lancedb" # For demo. In prod use persistent volume.
    
    vector_store = LanceDb(
        table_name=f"agent_{agent_id}",
        uri=db_path,
        search_type=SearchType.vector,
        embedder=OllamaEmbedder(id="nomic-embed-text", dimensions=768),
    )
    
    # Check if we need to drop table for schema update
    # With Ollama/Nomic (768), we must ensure table matches.
    
    knowledge = CombinedKnowledgeBase(
        sources=knowledge_sources,
        vector_db=vector_store,
    )
    
    return knowledge

def get_agent_runner(agent_id: str) -> Agent:
    supabase = get_supabase_client()
    
    # 1. Get Agent Metadata
    agent_res = supabase.table("agents").select("*").eq("id", agent_id).execute()
    if not agent_res.data:
        raise ValueError("Agent not found")
    agent_data = agent_res.data[0]
    
    # 2. Get Model Config
    model_res = supabase.table("agent_models").select("*").eq("agent_id", agent_id).execute()
    if model_res.data:
        model_config = model_res.data[0]
        # Decrypt API Key
        # In a real app, use a proper encryption library.
        # For this prototype, we assume the frontend sends the raw key OR it's stored raw.
        # Ideally: api_key = decrypt(model_config["encrypted_api_key"])
        api_key = model_config.get("encrypted_api_key") 
        
        # OpenRouter or OpenAI might have been saved with just 'openai' provider in some flows,
        # but we should respect the stored provider.
        model = get_agent_model(model_config["provider"], model_config["model"], api_key)
    else:
        # Default to Ollama
        model = get_agent_model("ollama", "llama3.1")
        
    # 3. Get Knowledge
    knowledge = build_knowledge_base(agent_id, supabase)
    
    # CRITICAL FIX: Ensure knowledge is actually loaded into the vector DB
    # If the background task failed or was skipped, this ensures the table has data.
    if knowledge:
        print(f"DEBUG: Verifying/Loading knowledge for agent {agent_id}")
        try:
            knowledge.load(recreate=False)
        except Exception as e:
            print(f"ERROR: Failed to load knowledge on runtime: {e}")
    
    # 4. Create Agent
    return Agent(
        name=agent_data["name"],
        model=model,
        knowledge=knowledge,
        instructions=[
            "You are a helpful AI assistant with access to a knowledge base.",
            "ALWAYS search your knowledge base first using the `search_knowledge_base` tool to answer questions.",
            "Answer primarily based on the provided documents.",
            "If the answer is definitely not in the documents, you may use your general knowledge but MUST mention that it's not from the source.",
            "Be concise and professional."
        ],
        show_tool_calls=True,
        search_knowledge=True, # Force search capability
        read_chat_history=True,
        debug_mode=True, 
    )

def run_agent_stream(agent_id: str, message: str) -> Generator[str, None, None]:
    agent = get_agent_runner(agent_id)
    
    # Ensure usage of knowledge
    # agent.print_response(message, stream=True)
    # We need to yield strings
    
    try:
        response = agent.run(message, stream=True)
        for chunk in response:
            # Agno chunk.content is usually the delta string
            if hasattr(chunk, 'content') and chunk.content:
                yield chunk.content
            elif isinstance(chunk, str):
                yield chunk
    except Exception as e:
        print(f"Error running agent: {e}")
        yield f"Error: {str(e)}"
