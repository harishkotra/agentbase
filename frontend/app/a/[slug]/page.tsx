"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function PublicChat() {
    const { slug } = useParams();
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);

    const sendMessage = async () => {
        if (!input.trim() || loading) return;
        const userMsg = { role: "user", content: input };
        setMessages(prev => [...prev, userMsg]);
        setInput("");
        setLoading(true);

        setMessages(prev => [...prev, { role: "assistant", content: "" }]);

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat/public/${slug}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: input })
            });

            if (!response.ok) {
                setMessages(prev => {
                    const newMsgs = [...prev];
                    newMsgs[newMsgs.length - 1].content = "Error: Failed to get response.";
                    return newMsgs;
                });
                setLoading(false);
                return;
            }

            const reader = response.body?.getReader();
            const decoder = new TextDecoder();

            if (reader) {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    const text = decoder.decode(value, { stream: true });
                    setMessages(prev => {
                        const newMsgs = [...prev];
                        const last = newMsgs[newMsgs.length - 1];
                        last.content += text;
                        return newMsgs;
                    });
                }
            }

        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            <header className="bg-white border-b py-4 px-6 shadow-sm">
                <h1 className="font-bold text-xl">Agentbase Chat</h1>
            </header>

            <main className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-3xl mx-auto space-y-4">
                    {messages.length === 0 && (
                        <div className="text-center text-gray-500 mt-20">
                            <p className="text-lg">Start a conversation with this agent.</p>
                        </div>
                    )}
                    {messages.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${m.role === 'user'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white border shadow-sm text-gray-800'
                                }`}>
                                {m.content}
                            </div>
                        </div>
                    ))}
                </div>
            </main>

            <footer className="bg-white border-t p-4">
                <div className="max-w-3xl mx-auto flex gap-2">
                    <Input
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder="Type your message..."
                        onKeyDown={e => e.key === 'Enter' && sendMessage()}
                        className="flex-1"
                        disabled={loading}
                    />
                    <Button onClick={sendMessage} disabled={loading}>
                        {loading ? "..." : "Send"}
                    </Button>
                </div>
            </footer>
        </div>
    );
}
