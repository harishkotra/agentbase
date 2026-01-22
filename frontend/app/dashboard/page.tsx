"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";

interface Agent {
    id: string;
    name: string;
    description: string;
    slug: string;
    is_public: boolean;
    created_at: string;
}

export default function Dashboard() {
    const [agents, setAgents] = useState<Agent[]>([]);
    const [loading, setLoading] = useState(true);
    const [newAgentName, setNewAgentName] = useState("");
    const router = useRouter();
    const [user, setUser] = useState<any>(null);

    useEffect(() => {
        const checkUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                // Redirect to login (or simple auth for demo)
                // For now, we allow anonymous or assume setup
                // router.push("/login");
                console.log("No session");
                if (process.env.NODE_ENV === 'development') {
                    // Auto-login or simplified flow for dev
                    // For now, we'll stop loading and show login prompt
                    setLoading(false);
                } else {
                    router.push("/login?next=/dashboard"); // Assuming login page exists
                }
            } else {
                setUser(session.user);
                fetchAgents(session.user.id);
            }
        };
        checkUser();
    }, [router]);

    const fetchAgents = async (userId: string) => {
        try {
            const { data, error } = await supabase
                .from("agents")
                .select("*")
                .eq("user_id", userId)
                .order("created_at", { ascending: false });

            if (data) setAgents(data);
        } catch (error) {
            console.error("Error fetching agents:", error);
        } finally {
            setLoading(false);
        }
    };

    const createAgent = async () => {
        if (!user) return alert("Please sign in first");

        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/agents/?user_id=${user.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newAgentName,
                    description: "New AI Assistant",
                    is_public: false
                })
            });

            if (res.ok) {
                const newAgent = await res.json();
                router.push(`/agent/${newAgent.id}`);
            } else {
                alert("Failed to create agent");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const deleteAgent = async (agentId: string) => {
        if (!confirm("Are you sure you want to delete this agent? This action cannot be undone.")) return;

        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/agents/${agentId}?user_id=${user.id}`, {
                method: "DELETE",
            });
            if (res.ok) {
                setAgents(agents.filter(a => a.id !== agentId));
            } else {
                alert("Failed to delete agent");
            }
        } catch (e) {
            console.error(e);
        }
    };

    return (
        <div className="container mx-auto py-10">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">My Agents</h1>
                {!user && (
                    <Button variant="secondary" onClick={() => router.push("/login")}>
                        Log In to Create
                    </Button>
                )}
                {user && (
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button><Plus className="mr-2 h-4 w-4" /> Create Agent</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Create New Agent</DialogTitle>
                                <DialogDescription>
                                    Give your agent a name to get started.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">Name</Label>
                                    <Input
                                        id="name"
                                        value={newAgentName}
                                        onChange={(e) => setNewAgentName(e.target.value)}
                                        className="col-span-3"
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={createAgent}>Create</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {loading ? (
                <div>Loading...</div>
            ) : (
                agents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg bg-gray-50/50">
                        <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                            <Plus className="h-8 w-8 text-primary" />
                        </div>
                        <h3 className="text-xl font-semibold mb-2">No agents created yet</h3>
                        <p className="text-gray-500 text-center max-w-sm mb-6">
                            Create your first agent to start building a knowledge-grounded AI assistant.
                        </p>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button size="lg"><Plus className="mr-2 h-4 w-4" /> Create First Agent</Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Create New Agent</DialogTitle>
                                    <DialogDescription>
                                        Give your agent a name to get started.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="name-empty" className="text-right">Name</Label>
                                        <Input
                                            id="name-empty"
                                            value={newAgentName}
                                            onChange={(e) => setNewAgentName(e.target.value)}
                                            className="col-span-3"
                                        />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button onClick={createAgent}>Create</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {agents.map((agent) => (
                            <Card key={agent.id}>
                                <CardHeader>
                                    <CardTitle>{agent.name}</CardTitle>
                                    <CardDescription>{agent.description}</CardDescription>
                                </CardHeader>
                                <CardFooter className="flex justify-between">
                                    <div className="flex gap-2">
                                        <Button variant="outline" asChild>
                                            <Link href={`/agent/${agent.id}`}>Manage</Link>
                                        </Button>
                                        {agent.is_public && (
                                            <Button variant="ghost" asChild>
                                                <Link href={`/a/${agent.slug}`} target="_blank">View Public</Link>
                                            </Button>
                                        )}
                                    </div>
                                    <Button variant="destructive" size="icon" onClick={() => deleteAgent(agent.id)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                )
            )}
        </div>
    );
}
