'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Bot, Search, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface AssistantResponse {
  conversationId: string;
  answer: string;
  provider: string;
  scopedCameraCount: number;
  verifiedEventCount: number;
  citations: string[];
}

const SAMPLE_PROMPTS = [
  'What happened in the factory today?',
  'Show all fire alerts from this week',
  'Which cameras are currently offline?',
  'Any yellow line obstructions detected?',
];

export default function AssistantPage() {
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; text: string; meta?: string }>>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      apiFetch<AssistantResponse>('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message }),
      }),
    onSuccess: (res) => {
      setHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          meta: `Scoped to ${res.scopedCameraCount} authorized camera(s) · ${res.verifiedEventCount} verified event(s)`,
        },
      ]);
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, chatMutation.isPending]);

  const sendMessage = (text: string) => {
    const msg = text.trim();
    if (!msg || chatMutation.isPending) return;
    setHistory((prev) => [...prev, { role: 'user', text: msg }]);
    setPrompt('');
    chatMutation.mutate(msg);
  };

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] flex-col gap-3 overflow-hidden">
      {/* Compact Header */}
      <div className="shrink-0">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">AI Assistant &amp; Video Search</h1>
        <p className="text-xs text-[var(--muted)] sm:text-sm">
          Ask questions in plain English — only searches cameras and alerts you are permitted to view
        </p>
      </div>

      {/* Scrollable Chat Messages Area */}
      <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-theme-sm sm:p-5">
        {history.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
              <Bot className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-[var(--text)]">Ask AI Assistant about your facilities</p>
            <p className="mt-1 max-w-md text-xs text-[var(--muted)]">
              Click any example below or type your own question in the box at the bottom.
            </p>
            <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
              {SAMPLE_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-medium text-[var(--text)] transition hover:border-[var(--accent)]/50 hover:bg-[var(--accent)]/10"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {history.map((item, idx) => (
              <div
                key={idx}
                className={`max-w-2xl rounded-2xl p-3.5 text-sm leading-relaxed ${
                  item.role === 'user'
                    ? 'ml-auto bg-[var(--accent)] text-white'
                    : 'border border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                <p className="whitespace-pre-wrap">{item.text}</p>
                {item.meta && <p className="mt-1.5 text-[11px] text-[var(--muted)]">{item.meta}</p>}
              </div>
            ))}
            {chatMutation.isPending && (
              <div className="max-w-xs rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs text-[var(--muted)]">
                Searching authorized cameras &amp; events...
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Pinned Bottom Input Bar */}
      <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-theme-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(prompt)}
            placeholder="Ask a question or search historical events..."
            className="w-full rounded-xl bg-transparent py-2 pl-9 pr-4 text-sm outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => sendMessage(prompt)}
          disabled={chatMutation.isPending || !prompt.trim()}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Ask
        </button>
      </div>
    </div>
  );
}
