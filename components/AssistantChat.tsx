'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ButtonSpinner } from '@/components/Loader';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi! I am your BMS Attendance Assistant. Ask me about your schedule, 75% target, or bunk planning in English, Hinglish, or Gujarati.',
};

const STARTER_PROMPTS = [
  'Which classes should I prioritize?',
  'Can I skip tomorrow and keep at least 75%?',
  'How many classes until I reach 80% overall?',
  'Kal ka schedule aur attendance status kya hai?',
  '75% mate ketla lecture bharva padse?',
];

export function AssistantChat({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<'chat' | 'history'>('chat');
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [historyMessages, setHistoryMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(0);

  function nextMsgId(prefix: string) {
    msgSeqRef.current += 1;
    return `${prefix}-${msgSeqRef.current}`;
  }

  async function fetchHistory() {
    setIsLoadingHistory(true);
    try {
      const res = await fetch('/api/chat');
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: Message[];
      };
      setHistoryMessages(data.messages ?? []);
    } catch {
      // Ignore history fetch errors
    } finally {
      setIsLoadingHistory(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, activeTab]);

  async function handleClearHistory() {
    setHistoryMessages([]);
    try {
      await fetch('/api/chat', { method: 'DELETE' });
    } catch {
      // Ignore clear error
    }
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: nextMsgId('u'),
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .filter((m) => m.id !== 'welcome')
            .slice(-8)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      const replyText =
        data.reply ||
        data.error ||
        'Sorry, I could not process that request right now.';

      setMessages((prev) => [
        ...prev,
        { id: nextMsgId('a'), role: 'assistant', content: replyText },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId('a'),
          role: 'assistant',
          content: 'Network error. Please try again in a moment.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className={`flex flex-col ${
        compact ? 'h-[430px]' : 'h-[calc(100vh-14rem)] min-h-[480px]'
      }`}
    >
      {/* Separate Chat / History Section Switcher */}
      <div className="flex items-center justify-between border-b border-slate-200/60 px-4 py-2 dark:border-zinc-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              activeTab === 'chat'
                ? 'btn-corporate shadow-xs'
                : 'text-slate-600 hover:bg-white/60 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('history');
              void fetchHistory();
            }}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              activeTab === 'history'
                ? 'btn-corporate shadow-xs'
                : 'text-slate-600 hover:bg-white/60 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
            }`}
          >
            History
          </button>
        </div>

        {activeTab === 'history' && historyMessages.length > 0 && (
          <button
            type="button"
            onClick={() => void handleClearHistory()}
            className="text-xs font-semibold text-[#DC2626] hover:underline dark:text-[#F87171]"
          >
            Clear History
          </button>
        )}
      </div>

      {activeTab === 'history' ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {isLoadingHistory ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <ButtonSpinner />
              <span>Loading history...</span>
            </div>
          ) : historyMessages.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
              No past messages yet.
            </div>
          ) : (
            historyMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'btn-corporate shadow-xs'
                      : 'border border-white/60 bg-white/80 text-slate-800 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Active Chat Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'btn-corporate shadow-xs'
                      : 'border border-white/60 bg-white/80 text-slate-800 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border border-white/60 bg-white/80 px-4 py-2.5 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300">
                  <ButtonSpinner />
                  <span>Calculating...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Starter Prompt Chips */}
          {messages.length <= 2 && (
            <div className="flex gap-2 overflow-x-auto border-t border-slate-200/60 px-4 py-2.5 dark:border-zinc-800">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="shrink-0 rounded-full border border-[#2563EB]/30 bg-white/75 px-3 py-1 text-xs font-medium text-[#1E3A8A] transition hover:bg-white dark:border-[#60EFFF]/30 dark:bg-zinc-900 dark:text-[#60EFFF]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200/70 p-3 dark:border-zinc-800"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder="Ask in English, Hinglish, or Gujarati..."
              className="flex-1 rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="btn-corporate rounded-xl px-4 py-2 text-sm font-semibold shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export function FloatingAssistantDrawer() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed right-4 bottom-20 z-40 md:right-6 md:bottom-6">
      {isOpen && (
        <div className="glass-card mb-3 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-3xl shadow-2xl sm:w-96">
          <div className="hero-oceanic flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-sm font-bold text-white">BMS Assistant</p>
              <p className="text-[11px] text-white/85">
                English · Hinglish · Gujarati
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/assistant"
                onClick={() => setIsOpen(false)}
                className="rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/30"
              >
                Full View
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg bg-white/20 px-2 py-1 text-xs font-bold text-white hover:bg-white/30"
              >
                X
              </button>
            </div>
          </div>

          <AssistantChat compact />
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsOpen((o) => !o)}
          aria-label="Toggle BMS Assistant"
          className="btn-corporate flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-xl shadow-[#2563EB]/30 transition hover:scale-105"
        >
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>{isOpen ? 'Close' : 'Ask BMS'}</span>
        </button>
      </div>
    </div>
  );
}
