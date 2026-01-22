from fastapi import APIRouter, Depends, HTTPException, status
from typing import List
from app.database import get_supabase_client
from app.schemas import AgentCreate, AgentOut, ModelConfigCreate, ModelConfigOut
from supabase import Client
import secrets
from slugify import slugify

router = APIRouter()

def get_current_user(token: str):
    # This is a placeholder. In a real app, we verify the JWT from the header.
    # We will assume the frontend sends the Supabase JWT.
    # FastAPI dependency to extract user from Supabase Auth.
    pass

# For this demo, we might rely on the client passing the user_id or handle auth purely via Supabase library using the token.
# A better pattern is to pass the `Authorization` header to the Supabase client.

def get_auth_client(token: str = None) -> Client:
    # In a real scenario, we'd initialize the client with the user's token
    # strictly for RLS.
    # For now, we will use the admin client but verify specific ownership in logic 
    # if we don't have the user token flow set up perfectly yet.
    # Best practice: Forward the Bearer token.
    return get_supabase_client()

@router.post("/", response_model=AgentOut)
def create_agent(agent: AgentCreate, user_id: str): # user_id passed for simplicity in this turn, normally from auth
    supabase = get_supabase_client()
    
    # Generate unique slug
    base_slug = slugify(agent.name)
    slug = f"{base_slug}-{secrets.token_hex(4)}"
    
    data = {
        "user_id": user_id,
        "name": agent.name,
        "description": agent.description,
        "slug": slug,
        "is_public": agent.is_public
    }
    
    res = supabase.table("agents").insert(data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create agent")
        
    return res.data[0]

@router.get("/", response_model=List[AgentOut])
def list_agents(user_id: str):
    supabase = get_supabase_client()
    res = supabase.table("agents").select("*").eq("user_id", user_id).execute()
    return res.data

@router.get("/{agent_id}", response_model=AgentOut)
def get_agent(agent_id: str):
    supabase = get_supabase_client()
    res = supabase.table("agents").select("*").eq("id", agent_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Agent not found")
    return res.data[0]

@router.put("/{agent_id}/model", response_model=ModelConfigOut)
def update_agent_model(agent_id: str, config: ModelConfigCreate):
    supabase = get_supabase_client()
    
    # Check agent exists
    # (Omitted validation for brevity)
    
    # Encrypt API Key if present
    # TODO: Implement actual encryption using settings.ENCRYPTION_KEY
    encrypted_key = config.api_key # Placeholder
    
    data = {
        "agent_id": agent_id,
        "provider": config.provider,
        "model": config.model,
        "encrypted_api_key": encrypted_key
    }
    
    # Upsert based on agent_id unique constraint
    res = supabase.table("agent_models").upsert(data, on_conflict="agent_id").execute()
    if not res.data:
         raise HTTPException(status_code=500, detail="Failed to update model config")
    
    return res.data[0]

@router.delete("/{agent_id}")
def delete_agent(agent_id: str, user_id: str):
    supabase = get_supabase_client()
    
    # Verify ownership
    res = supabase.table("agents").select("id").eq("id", agent_id).eq("user_id", user_id).execute()
    if not res.data:
         raise HTTPException(status_code=404, detail="Agent not found or unauthorized")

    # Drop LanceDB table
    try:
        import lancedb
        db_path = "/tmp/agentbase_lancedb"
        db = lancedb.connect(db_path)
        table_name = f"agent_{agent_id}"
        if table_name in db.table_names():
            db.drop_table(table_name)
    except Exception as e:
        print(f"Error dropping LanceDB table: {e}")

    # Delete files from Supabase Storage
    try:
        # 1. Get list of files
        files_res = supabase.table("knowledge_sources").select("file_path").eq("agent_id", agent_id).execute()
        if files_res.data:
            files_to_delete = [f"{agent_id}/knowledge/{f['file_path']}" for f in files_res.data]
            
            # 2. Delete from Storage
            # Supabase remove takes a list of paths
            if files_to_delete:
                storage_res = supabase.storage.from_("agent_knowledge").remove(files_to_delete)
                print(f"Deleted {len(storage_res)} files from storage.")
    except Exception as e:
        print(f"Error deleting files from storage: {e}")

    # Delete from Supabase
    del_res = supabase.table("agents").delete().eq("id", agent_id).execute()
    
    return {"status": "success", "id": agent_id}
