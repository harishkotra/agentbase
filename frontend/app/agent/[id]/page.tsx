"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function AgentEditor() {
    const { id } = useParams();
    const [agent, setAgent] = useState<any>(null);
    const [files, setFiles] = useState<any[]>([]);
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");
    const [uploading, setUploading] = useState(false);

    // Model Config
    const [provider, setProvider] = useState("ollama");
    const [modelName, setModelName] = useState("llama3.1");
    const [apiKey, setApiKey] = useState("");

    // UI Logic
    const [isThinking, setIsThinking] = useState(false);
    const [ollamaModels, setOllamaModels] = useState<string[]>([]);

    useEffect(() => {
        if (id) {
            fetchAgent();
            fetchFiles();
            fetchOllamaModels();
        }
    }, [id]);

    const fetchOllamaModels = async () => {
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/models/ollama`);
            if (res.ok) {
                const data = await res.json();
                setOllamaModels(data.models.map((m: any) => m.name));
            }
        } catch (e) {
            console.error("Failed to fetch Ollama models", e);
        }
    };

    const fetchAgent = async () => {
        const { data } = await supabase.from("agents").select("*").eq("id", id).single();
        setAgent(data);
        // Fetch model config too
        const { data: modelData } = await supabase.from("agent_models").select("*").eq("agent_id", id).single();
        if (modelData) {
            setProvider(modelData.provider);
            setModelName(modelData.model);
        }
    };

    const fetchFiles = async () => {
        const { data } = await supabase.from("knowledge_sources").select("*").eq("agent_id", id);
        setFiles(data || []);
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;
        setUploading(true);

        const file = e.target.files[0];
        const filePath = `${id}/knowledge/${file.name}`;

        // 1. Upload to Storage
        const { error: uploadError } = await supabase.storage.from("agent_knowledge").upload(filePath, file);

        if (uploadError) {
            alert("Upload failed: " + uploadError.message);
            setUploading(false);
            return;
        }

        // 2. Insert into DB
        const { error: dbError } = await supabase.from("knowledge_sources").insert({
            agent_id: id,
            file_path: file.name,
            file_type: file.type,
            status: "uploaded"
        });

        if (!dbError) {
            // 3. Trigger Ingestion
            await fetch(`${process.env.NEXT_PUBLIC_API_URL}/knowledge/ingest`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ agent_id: id })
            });
            alert("File uploaded and ingestion started!");
            fetchFiles();
        } else {
            alert("Database error: " + dbError.message);
        }

        setUploading(false);
    };

    const saveModelConfig = async () => {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/agents/${id}/model`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                provider,
                model: modelName,
                api_key: apiKey
            })
        });
        alert("Saved");
    };

    const toggleDeploy = async (checked: boolean) => {
        // Direct update for speed
        await supabase.from("agents").update({ is_public: checked }).eq("id", id);
        setAgent({ ...agent, is_public: checked });
    };

    const sendMessage = async () => {
        if (!input.trim()) return;
        const userMsg = { role: "user", content: input };
        setMessages(prev => [...prev, userMsg]);
        setInput("");

        // setMessages(prev => [...prev, { role: "assistant", content: "" }]); 
        setIsThinking(true);

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat/preview/${id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: input })
            });

            if (!response.ok) throw new Error("Chat failed");

            // This is a simplified stream reader
            const reader = response.body?.getReader();
            const decoder = new TextDecoder();

            if (reader) {
                let isFirstChunk = true;
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const text = decoder.decode(value, { stream: true });

                    if (isFirstChunk) {
                        setIsThinking(false);
                        setMessages(prev => [...prev, { role: "assistant", content: text }]);
                        isFirstChunk = false;
                    } else {
                        // Append text to last message
                        setMessages(prev => {
                            const newMsgs = [...prev];
                            // Create a NEW object for the last message to trigger React diff
                            const lastMsg = { ...newMsgs[newMsgs.length - 1] };
                            lastMsg.content += text;
                            newMsgs[newMsgs.length - 1] = lastMsg;
                            return newMsgs;
                        });
                    }
                }
            }

        } catch (e) {
            console.error(e);
            setIsThinking(false);
        }
    };

    if (!agent) return <div>Loading...</div>;

    return (
        <div className="container mx-auto py-6 h-screen flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold">{agent.name}</h1>
                    <p className="text-sm text-gray-500">Slug: {agent.slug}</p>
                </div>
                <div className="flex items-center space-x-2">
                    <Label htmlFor="public-mode">Public Deployment</Label>
                    <Switch id="public-mode" checked={agent.is_public} onCheckedChange={toggleDeploy} />
                    {agent.is_public && (
                        <Button variant="link" asChild>
                            <a href={`/a/${agent.slug}`} target="_blank">Open Public URL</a>
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 h-full overflow-hidden">
                {/* Left Column: Config */}
                <div className="lg:col-span-1 space-y-6 overflow-y-auto pr-2">
                    <Card>
                        <CardHeader><CardTitle>Knowledge Base</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <Input type="file" onChange={handleUpload} disabled={uploading} />
                            {uploading && <p className="text-sm text-gray-500">Uploading...</p>}

                            <div className="space-y-2">
                                {files.map(f => (
                                    <div key={f.id} className="flex justify-between items-center p-2 border rounded text-sm">
                                        <span className="truncate max-w-[150px]">{f.file_path}</span>
                                        <Badge variant={f.status === 'ready' ? 'default' : 'secondary'}>{f.status}</Badge>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>Model Configuration</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>Provider</Label>
                                {/* Simple Select using native for speed */}
                                <select className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={provider} onChange={e => setProvider(e.target.value)}>
                                    <option value="ollama">Ollama (Local)</option>
                                    <option value="openai">OpenAI</option>
                                    <option value="anthropic">Anthropic</option>
                                    <option value="openrouter">OpenRouter</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label>Model</Label>
                                {provider === 'ollama' && ollamaModels.length > 0 ? (
                                    <select
                                        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                        value={modelName}
                                        onChange={e => setModelName(e.target.value)}
                                    >
                                        {ollamaModels.map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                ) : (
                                    <Input value={modelName} onChange={e => setModelName(e.target.value)} placeholder="e.g. gpt-4o" />
                                )}
                            </div>
                            {provider !== 'ollama' && (
                                <div className="space-y-2">
                                    <Label>API Key</Label>
                                    <Input
                                        type="password"
                                        value={apiKey}
                                        onChange={e => setApiKey(e.target.value)}
                                        placeholder={apiKey ? "Update existing key" : "sk-..."}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Required for {provider === 'openai' ? 'OpenAI' : provider === 'anthropic' ? 'Anthropic' : 'OpenRouter'}.
                                    </p>
                                </div>
                            )}
                            <Button onClick={saveModelConfig} className="w-full">Save Config</Button>
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column: Chat */}
                <div className="lg:col-span-2 flex flex-col h-full bg-slate-50 border rounded-lg overflow-hidden">
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] rounded-lg p-3 ${m.role === 'user' ? 'bg-black text-white' : 'bg-white border shadow-sm'}`}>
                                    {m.role === 'user' ? (
                                        m.content
                                    ) : (
                                        <div className="prose prose-sm max-w-none dark:prose-invert">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                {m.content}
                                            </ReactMarkdown>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                        {isThinking && (
                            <div className="flex justify-start">
                                <div className="bg-white border shadow-sm rounded-lg p-3 flex items-center space-x-2">
                                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="p-4 border-t bg-white flex gap-2">
                        <Input
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder="Ask your agent..."
                            onKeyDown={e => e.key === 'Enter' && sendMessage()}
                        />
                        <Button onClick={sendMessage}>Send</Button>
                    </div>
                </div>
            </div >
        </div >
    );
}
