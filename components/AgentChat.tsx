"use client";

import { useEffect, useRef, useState } from "react";
import { api, type ChatMessageDTO } from "@/lib/api";

const SUGGESTIONS = [
  "Post 6 times a day",
  "Make it way more unhinged",
  "Switch my fame to cooking fails",
  "Pause for now",
];

export function AgentChat({ onConfigChange }: { onConfigChange: () => void }) {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function loadHistory() {
    try {
      const { messages } = await api.chatHistory();
      setMessages(messages);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setInput("");
    setSending(true);
    // Optimistically show the user's message.
    const optimistic: ChatMessageDTO = {
      id: Date.now(),
      role: "user",
      content: message,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    try {
      const { reply } = await api.chatSend(message);
      setMessages((m) => [...m, reply]);
      onConfigChange();
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          id: Date.now() + 1,
          role: "agent",
          content: `Oof, I glitched: ${e instanceof Error ? e.message : "unknown error"}`,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-snap-smoke/60 px-5 py-4">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-snap-yellow text-sm">🤖</span>
        <div>
          <p className="text-sm font-black leading-none">Chat with CelebMe</p>
          <p className="mt-1 text-[11px] text-snap-cloud/40">Boss it around. It listens (mostly).</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-2xl bg-snap-smoke/40" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-snap-cloud/40">
            Say hi 👋 or tell me how to change your fame strategy.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                  m.role === "user"
                    ? "bg-snap-yellow font-semibold text-snap-black"
                    : "bg-snap-smoke text-snap-cloud"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-snap-smoke px-4 py-3 text-sm text-snap-cloud/60">
              <span className="inline-flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-snap-cloud/50 [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-snap-cloud/50 [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-snap-cloud/50" />
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-snap-smoke/60 px-4 py-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              disabled={sending}
              className="rounded-full bg-snap-black px-3 py-1 text-[11px] font-semibold text-snap-cloud/60 transition hover:text-snap-yellow disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tell the agent what to do…"
            aria-label="Message the agent"
            className="snap-input flex-1 py-2.5"
          />
          <button type="submit" disabled={sending || !input.trim()} className="snap-btn px-4 py-2.5">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
