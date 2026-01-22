from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from app.services.agent_runner import run_agent_stream
from app.database import get_supabase_client
from app.schemas import ChatRequest

router = APIRouter()

@router.post("/public/{slug}")
async def public_chat(slug: str, request: ChatRequest):
    supabase = get_supabase_client()
    
    # 1. Resolve slug to agent_id
    res = supabase.table("agents").select("id, is_public").eq("slug", slug).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    agent = res.data[0]
    if not agent["is_public"]:
        raise HTTPException(status_code=403, detail="Agent is not public")
    
    # 2. Run Agent
    # We use a generator for SSE
    return StreamingResponse(
        run_agent_stream(agent["id"], request.message),
        media_type="text/event-stream"
    )

@router.post("/preview/{agent_id}")
async def preview_chat(agent_id: str, request: ChatRequest):
    # Verify ownership (TODO: Add Auth dependency)
    # supabase = get_supabase_client()
    # verify_ownership(agent_id, user)
    
    return StreamingResponse(
        run_agent_stream(agent_id, request.message),
        media_type="text/event-stream"
    )
