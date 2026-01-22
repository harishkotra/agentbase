from fastapi import APIRouter, BackgroundTasks, HTTPException
from app.services.agent_runner import build_knowledge_base
from app.database import get_supabase_client
from pydantic import BaseModel

router = APIRouter()

class IngestRequest(BaseModel):
    agent_id: str

def ingest_task(agent_id: str):
    supabase = get_supabase_client()
    
    # Update status to processing
    supabase.table("knowledge_sources").update({"status": "processing"}).eq("agent_id", agent_id).eq("status", "uploaded").execute()
    
    try:
        knowledge = build_knowledge_base(agent_id, supabase)
        if knowledge:
            print(f"Loading knowledge for agent {agent_id}...")
            knowledge.load(recreate=False) # Upsert
            
        # Update status to ready
        print(f"Ingestion successful for {agent_id}")
        supabase.table("knowledge_sources").update({"status": "ready"}).eq("agent_id", agent_id).eq("status", "processing").execute()
        
    except Exception as e:
        print(f"Ingestion failed for agent {agent_id}: {e}")
        supabase.table("knowledge_sources").update({"status": "failed"}).eq("agent_id", agent_id).eq("status", "processing").execute()


@router.post("/ingest")
def trigger_ingestion(request: IngestRequest, background_tasks: BackgroundTasks):
    # Verify ownership logic here
    background_tasks.add_task(ingest_task, request.agent_id)
    return {"status": "Ingestion started"}
