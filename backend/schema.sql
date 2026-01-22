-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Agents Table
create table agents (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) not null,
  name text not null,
  slug text unique not null,
  description text,
  is_public boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Knowledge Sources Table
create table knowledge_sources (
  id uuid primary key default uuid_generate_v4(),
  agent_id uuid references agents(id) on delete cascade not null,
  file_path text not null,
  file_type text not null,
  status text check (status in ('uploaded', 'processing', 'ready', 'failed')) default 'uploaded' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Agent Models Table (BYOK)
create table agent_models (
  id uuid primary key default uuid_generate_v4(),
  agent_id uuid references agents(id) on delete cascade not null,
  provider text check (provider in ('ollama', 'openai', 'anthropic', 'groq')) not null,
  model text not null,
  encrypted_api_key text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(agent_id) -- Configure one model per agent
);

-- Row Level Security (RLS)

-- Enable RLS
alter table agents enable row level security;
alter table knowledge_sources enable row level security;
alter table agent_models enable row level security;

-- Policies for Agents
create policy "Users can view their own agents" 
  on agents for select 
  using (auth.uid() = user_id);

create policy "Users can insert their own agents" 
  on agents for insert 
  with check (auth.uid() = user_id);

create policy "Users can update their own agents" 
  on agents for update 
  using (auth.uid() = user_id);

create policy "Users can delete their own agents" 
  on agents for delete 
  using (auth.uid() = user_id);

create policy "Public can view deployed agents" 
  on agents for select 
  using (is_public = true);

-- Policies for Knowledge Sources
create policy "Users can manage knowledge for their agents" 
  on knowledge_sources for all 
  using (exists (select 1 from agents where agents.id = knowledge_sources.agent_id and agents.user_id = auth.uid()));

-- Policies for Agent Models
create policy "Users can manage models for their agents" 
  on agent_models for all 
  using (exists (select 1 from agents where agents.id = agent_models.agent_id and agents.user_id = auth.uid()));

-- Storage Bucket Policies
-- (You need to create a bucket named 'agent_knowledge' in Supabase dashboard)
-- Policy: "Agent Knowledge Access"
-- (auth.uid() = (storage.foldername(name))[1]::uuid) -- This might be tricky with the path structure /agents/{agent_id}/...
-- Simplified storage policy for now:
-- INSERT: metadata->agent_id belongs to user
-- SELECT: metadata->agent_id belongs to user OR public agent
