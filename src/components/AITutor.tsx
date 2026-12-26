import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Send,
  User,
  Settings,
  Sparkles,
  X,
  Wifi,
  WifiOff,
  RotateCcw,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "../lib/utils";
import type { Lesson } from "../data/curriculum";
import {
  DEFAULT_ZOTH_BOT_URL,
  generateLocalTutorReply,
  getQuickPrompts,
  queryZothBotOS,
} from "../lib/pythonTutor";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: "local" | "zoth-bot";
}

interface AITutorProps {
  lesson: Lesson;
  externalPrompt?: { text: string; nonce: number } | null;
  onClose?: () => void;
}

const BOT_ENABLED_KEY = "python30days_zothbot_enabled";
const BOT_URL_KEY = "python30days_zothbot_url";
const CODE_STORAGE_KEY = "python30days_code_v1";

function readDayCode(dayId: number): string | undefined {
  try {
    const raw = localStorage.getItem(CODE_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return typeof parsed?.[String(dayId)] === "string"
      ? parsed[String(dayId)]
      : undefined;
  } catch {
    return undefined;
  }
}

export function AITutor({ lesson, externalPrompt, onClose }: AITutorProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      source: "local",
      content: `Hi! I'm your **Offline Python Tutor** for **Day ${lesson.id}: ${lesson.title}**. Ask about syntax, paste an error message, or request a line-by-line walkthrough — works 100% offline with zero API keys.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Optional Tailscale / Local Zoth Bot OS bridge (off by default; zero blocking errors)
  const [showSettings, setShowSettings] = useState(false);
  const [zothBotEnabled, setZothBotEnabled] = useState(false);
  const [zothBotUrl, setZothBotUrl] = useState(DEFAULT_ZOTH_BOT_URL);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLessonIdRef = useRef<number>(lesson.id);

  useEffect(() => {
    try {
      setZothBotEnabled(localStorage.getItem(BOT_ENABLED_KEY) === "true");
      const savedUrl = localStorage.getItem(BOT_URL_KEY);
      if (savedUrl) setZothBotUrl(savedUrl);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    if (prevLessonIdRef.current !== lesson.id) {
      prevLessonIdRef.current = lesson.id;
      setMessages([
        {
          role: "assistant",
          source: zothBotEnabled ? "zoth-bot" : "local",
          content: `Switched to **Day ${lesson.id}: ${lesson.title}**. Ask for a hint, paste an error, or tap **Walk through today's code**.`,
        },
      ]);
    }
  }, [lesson.id, lesson.title, zothBotEnabled]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleToggleZothBot = (enabled: boolean) => {
    setZothBotEnabled(enabled);
    setStatusNotice(null);
    try {
      localStorage.setItem(BOT_ENABLED_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
  };

  const handleUrlChange = (url: string) => {
    setZothBotUrl(url);
    try {
      localStorage.setItem(BOT_URL_KEY, url.trim() || DEFAULT_ZOTH_BOT_URL);
    } catch {
      // Ignore storage error
    }
  };

  const sendQuestion = async (rawText: string) => {
    const userMessage = rawText.trim();
    if (!userMessage || isTyping) return;

    setInput("");
    setStatusNotice(null);
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsTyping(true);

    const currentCode = readDayCode(lesson.id);

    // Optional online Zoth Bot OS relay when explicitly enabled; seamlessly falls back to Offline Tutor
    if (zothBotEnabled && zothBotUrl.trim()) {
      const remoteReply = await queryZothBotOS(
        zothBotUrl,
        userMessage,
        lesson,
        currentCode
      );
      if (remoteReply) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: remoteReply, source: "zoth-bot" },
        ]);
        setIsTyping(false);
        return;
      }
      setStatusNotice(
        "Zoth Bot OS unreachable — answered instantly with the built-in Offline Tutor."
      );
    }

    const reply = generateLocalTutorReply(userMessage, lesson, currentCode);
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: reply, source: "local" },
    ]);
    setIsTyping(false);
  };

  useEffect(() => {
    if (externalPrompt && externalPrompt.text) {
      void sendQuestion(externalPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt?.nonce]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const quickPrompts = getQuickPrompts(lesson);

  return (
    <div className="flex flex-col h-full bg-white border-l border-slate-200">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-slate-200 bg-slate-50 justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="bg-slate-900 p-2 rounded-xl text-yellow-400 shrink-0">
            <Bot size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 text-sm leading-tight truncate">
              Python Tutor
            </h2>
            <p
              className={cn(
                "text-[10px] font-mono font-semibold uppercase tracking-wider",
                zothBotEnabled ? "text-blue-700" : "text-emerald-700"
              )}
            >
              {zothBotEnabled
                ? "Zoth Bot OS + Local Ready"
                : "100% Offline Rule Engine"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            aria-label="Configure optional Zoth Bot OS bridge"
            aria-expanded={showSettings}
            className={cn(
              "p-2 min-w-[38px] min-h-[38px] rounded-xl transition-colors border flex items-center justify-center",
              showSettings
                ? "bg-slate-900 text-white border-slate-900"
                : "text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-100"
            )}
            title="Tutor Engine & Optional Zoth Bot OS Bridge"
          >
            <Settings size={16} aria-hidden="true" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Python Tutor"
              className="p-2 min-w-[38px] min-h-[38px] rounded-xl text-slate-600 border border-slate-200 hover:bg-slate-100 flex items-center justify-center"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Optional Zoth Bot OS Bridge Settings Drawer */}
      {showSettings && (
        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider font-mono">
              {zothBotEnabled ? (
                <Wifi size={13} className="text-blue-600" aria-hidden="true" />
              ) : (
                <WifiOff size={13} className="text-emerald-600" aria-hidden="true" />
              )}
              Tutor Connection Mode
            </h3>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              aria-label="Close settings"
              className="text-slate-500 hover:text-slate-800 p-1"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Built-in <strong>Offline Rule-Based Tutor</strong> works anywhere with zero
            keys. Optionally connect to your local/Tailscale{" "}
            <strong>Zoth Bot OS</strong> when online.
          </p>

          <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer">
            <span className="text-xs font-semibold text-slate-800">
              Enable Zoth Bot OS Relay (Online)
            </span>
            <input
              type="checkbox"
              checked={zothBotEnabled}
              onChange={(e) => handleToggleZothBot(e.target.checked)}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </label>

          {zothBotEnabled && (
            <div className="flex gap-2">
              <input
                type="url"
                value={zothBotUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder={DEFAULT_ZOTH_BOT_URL}
                aria-label="Zoth Bot OS endpoint URL"
                className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-blue-600 font-mono"
              />
              <button
                type="button"
                onClick={() => handleUrlChange(DEFAULT_ZOTH_BOT_URL)}
                aria-label="Reset Zoth Bot OS URL to default"
                title="Reset to default Tailscale URL"
                className="px-2.5 py-2 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-900 bg-white"
              >
                <RotateCcw size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar"
        ref={scrollRef}
      >
        {statusNotice && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-[11px] text-sky-900">
            {statusNotice}
          </div>
        )}

        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={cn(
              "flex w-full gap-2.5 text-sm",
              msg.role === "user" ? "flex-row-reverse" : "flex-row"
            )}
          >
            <div
              className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-900 text-yellow-400"
              )}
            >
              {msg.role === "user" ? (
                <User size={14} aria-hidden="true" />
              ) : (
                <Bot size={14} aria-hidden="true" />
              )}
            </div>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2.5 overflow-x-auto",
                msg.role === "user"
                  ? "bg-blue-600 text-white rounded-tr-sm text-[13px] leading-relaxed"
                  : "bg-slate-100 text-slate-800 rounded-tl-sm border border-slate-200/70 tutor-markdown"
              )}
            >
              {msg.role === "assistant" ? (
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              ) : (
                <div className="whitespace-pre-wrap break-words">{msg.content}</div>
              )}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex w-full gap-2.5 text-sm">
            <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-slate-900 text-yellow-400">
              <Bot size={14} aria-hidden="true" />
            </div>
            <div className="bg-slate-100 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs text-slate-500">
              Analyzing…
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompts & Input */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void sendQuestion(prompt)}
              disabled={isTyping}
              className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-200 hover:border-blue-300 transition-colors text-left"
            >
              <Sparkles
                size={10}
                className="inline mr-1 text-amber-500"
                aria-hidden="true"
              />
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about Day ${lesson.id} or paste an error...`}
            aria-label={`Ask Python Tutor about Day ${lesson.id}`}
            className="flex-1 min-w-0 pl-3.5 pr-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-blue-600 text-sm text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            aria-label="Send question to Python Tutor"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors shrink-0"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
