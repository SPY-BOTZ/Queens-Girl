import { useState, useRef, useEffect } from "react";
import {
  Send,
  Users,
  User,
  ExternalLink,
  RotateCcw,
  Plus,
  ShieldCheck,
  AlertCircle,
  Check,
  UserPlus,
  Heart,
  Eye,
} from "lucide-react";
import { DEFAULT_WELCOME_MESSAGE } from "../data/pythonSource";
import type { BotStatus, ChatMessage, ChatType, TrackedChat } from "../types/bot";

interface SimulatorViewProps {
  chats: TrackedChat[];
  status: BotStatus | null;
  onRefreshData: () => Promise<void>;
}

const SAMPLE_PROMPTS: Array<{ label: string; text: string }> = [
  { label: "Hindi", text: "नमस्ते! मुझे आज के लिए एक अच्छी चाय की रेसिपी बताइए।" },
  { label: "Hinglish", text: "Bhai, Python mein Telegram bot deploy karne ke best free options kaunse hain?" },
  { label: "Bengali", text: "হ্যালো! আজকের আবহাওয়া কেমন থাকলে বাইরে ঘুরতে যাওয়া ভালো?" },
  { label: "Tamil", text: "வணக்கம்! நேரத்தை சரியாக நிர்வகிக்க 3 எளிய வழிகள் சொல்லுங்கள்." },
  { label: "English", text: "Summarize why multilingual group moderation helps Indian tech communities." },
  { label: "/stats", text: "/stats" },
  { label: "/adds", text: "/adds" },
  { label: "/start", text: "/start" },
];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

async function postJsonWithRetry(url: string, body: unknown, retries = 2) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const rawText = await res.text();
      let parsed: Record<string, unknown>;
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        if (res.status >= 502 && attempt < retries) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        throw new Error(`Server returned HTTP ${res.status}. Please try again.`);
      }
      return { res, data: parsed };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Unable to reach the bot backend. Please try again.");
}

export function SimulatorView({ chats, status, onRefreshData }: SimulatorViewProps) {
  const [selectedChatId, setSelectedChatId] = useState<number>(chats[0]?.id ?? -1001849201124);
  const [senderIsAdmin, setSenderIsAdmin] = useState<boolean>(true);
  const [inputText, setInputText] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [messagesByChat, setMessagesByChat] = useState<Record<number, ChatMessage[]>>({
    [-1001849201124]: [
      {
        id: "seed-1",
        chatId: -1001849201124,
        senderName: "Rohan Verma",
        senderId: 51234901,
        isBot: false,
        text: "Bhai log, aaj meetup 6 baje hai ya 7 baje?",
        timestamp: new Date(Date.now() - 600000).toISOString(),
      },
      {
        id: "seed-2",
        chatId: -1001849201124,
        senderName: "Queens_Girl55_bot",
        senderId: 0,
        isBot: true,
        text: "Namaste! Agar aap group ke pinned schedule ki baat kar rahe hain, toh kripya pinned message check karein ya organizer ko tag karke confirm kar lein.",
        detectedLanguage: "Hinglish",
        timestamp: new Date(Date.now() - 590000).toISOString(),
      },
    ],
  });

  // Config editing state
  const [systemInstruction, setSystemInstruction] = useState<string>(
    status?.systemInstruction ?? ""
  );
  const [welcomeMessage, setWelcomeMessage] = useState<string>(
    status?.welcomeMessage ?? ""
  );
  const [botUsername, setBotUsername] = useState<string>(
    status?.simulatorBotUsername ?? "Queens_Girl55_bot"
  );
  const [autoRomanticEnabled, setAutoRomanticEnabled] = useState<boolean>(
    status?.autoRomanticEnabled ?? true
  );
  const [romanticIntervalMinutes, setRomanticIntervalMinutes] = useState<number>(
    status?.romanticIntervalMinutes ?? 120
  );
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [configSaved, setConfigSaved] = useState<boolean>(false);
  const [savingWelcome, setSavingWelcome] = useState<boolean>(false);
  const [welcomeSaved, setWelcomeSaved] = useState<boolean>(false);
  const [welcomeError, setWelcomeError] = useState<string | null>(null);
  const [showWelcomePreview, setShowWelcomePreview] = useState<boolean>(false);

  // Quick add chat inline state
  const [showNewChat, setShowNewChat] = useState<boolean>(false);
  const [newChatTitle, setNewChatTitle] = useState<string>("");
  const [newChatType, setNewChatType] = useState<ChatType>("supergroup");

  const seenRomanticIdsRef = useRef<Set<string>>(new Set());
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (status) {
      setSystemInstruction(status.systemInstruction);
      setWelcomeMessage(status.welcomeMessage);
      setBotUsername(status.simulatorBotUsername);
      setAutoRomanticEnabled(status.autoRomanticEnabled);
      setRomanticIntervalMinutes(status.romanticIntervalMinutes);
    }
  }, [status]);

  useEffect(() => {
    if (chats.length > 0 && !chats.some((c) => c.id === selectedChatId)) {
      setSelectedChatId(chats[0].id);
    }
  }, [chats, selectedChatId]);

  // Poll scheduled romantic SMS feed every 30s when auto-romantic is enabled
  useEffect(() => {
    if (!autoRomanticEnabled) return;
    const checkFeed = async () => {
      try {
        const res = await fetch("/api/bot/romantic/feed");
        if (!res.ok) return;
        const data = (await res.json()) as {
          items?: Array<{ id: string; text: string; createdAt: string }>;
        };
        const latest = data.items?.[0];
        if (!latest || seenRomanticIdsRef.current.has(latest.id)) return;
        seenRomanticIdsRef.current.add(latest.id);

        const groupIds = chats.filter((c) => c.type !== "private").map((c) => c.id);
        if (groupIds.length === 0) return;

        setMessagesByChat((prev) => {
          const next = { ...prev };
          for (const gid of groupIds) {
            const existing = next[gid] ?? [];
            if (existing.some((m) => m.id === latest.id)) continue;
            next[gid] = [
              ...existing,
              {
                id: latest.id,
                chatId: gid,
                senderName: status?.telegramBotUsername || botUsername,
                senderId: 0,
                isBot: true,
                text: latest.text,
                detectedLanguage: "Hinglish · Auto Romantic SMS",
                timestamp: latest.createdAt,
              },
            ];
          }
          return next;
        });
      } catch {
        // Ignore background poll error
      }
    };

    const timer = setInterval(() => {
      void checkFeed();
    }, 30000);
    return () => clearInterval(timer);
  }, [autoRomanticEnabled, chats, botUsername, status?.telegramBotUsername]);

  const activeChat = chats.find((c) => c.id === selectedChatId) ?? chats[0];
  const activeMessages = activeChat ? messagesByChat[activeChat.id] ?? [] : [];

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages.length, sending]);

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? inputText).trim();
    if (!text || !activeChat || sending) return;

    setErrorMsg(null);
    if (!textOverride) setInputText("");

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      chatId: activeChat.id,
      senderName:
        activeChat.type === "private"
          ? activeChat.title
          : senderIsAdmin
            ? "Admin User"
            : "Group Member",
      senderId: activeChat.type === "private" ? activeChat.id : senderIsAdmin ? 999001 : 404112,
      isBot: false,
      isAdmin: senderIsAdmin,
      text,
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [activeChat.id]: [...(prev[activeChat.id] ?? []), userMessage],
    }));

    setSending(true);
    try {
      const { res, data } = await postJsonWithRetry("/api/bot/message", {
        chatId: activeChat.id,
        chatType: activeChat.type,
        chatTitle: activeChat.title,
        isAdmin: senderIsAdmin,
        text,
      });

      if (!res.ok) {
        setErrorMsg(String(data.error || "Unable to generate AI response."));
        if (typeof data.fallbackReply === "string" && data.fallbackReply) {
          const fallbackMsg: ChatMessage = {
            id: `msg-${Date.now()}-err`,
            chatId: activeChat.id,
            senderName: botUsername,
            senderId: 0,
            isBot: true,
            text: data.fallbackReply,
            isError: true,
            timestamp: new Date().toISOString(),
          };
          setMessagesByChat((prev) => ({
            ...prev,
            [activeChat.id]: [...(prev[activeChat.id] ?? []), fallbackMsg],
          }));
        }
      } else if (data.action === "ignored") {
        const noticeMsg: ChatMessage = {
          id: `msg-${Date.now()}-ign`,
          chatId: activeChat.id,
          senderName: "Bot Handler",
          senderId: 0,
          isBot: true,
          text: String(data.notice || "Command ignored (sender is not ADMIN_ID)."),
          isError: true,
          timestamp: new Date().toISOString(),
        };
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChat.id]: [...(prev[activeChat.id] ?? []), noticeMsg],
        }));
      } else if (typeof data.replyText === "string" && data.replyText) {
        const botMsg: ChatMessage = {
          id: `msg-${Date.now()}-b`,
          chatId: activeChat.id,
          senderName: status?.telegramBotUsername || botUsername,
          senderId: 0,
          isBot: true,
          text: data.replyText,
          detectedLanguage:
            typeof data.detectedLanguage === "string" ? data.detectedLanguage : undefined,
          inlineButton:
            data.inlineButton && typeof data.inlineButton === "object"
              ? (data.inlineButton as { label: string; url: string })
              : undefined,
          timestamp: new Date().toISOString(),
        };
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChat.id]: [...(prev[activeChat.id] ?? []), botMsg],
        }));
      }

      void onRefreshData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to reach the bot backend. Please try again."
      );
    } finally {
      setSending(false);
    }
  }

  async function handleSimulateMemberJoin() {
    if (!activeChat || sending) return;
    setErrorMsg(null);
    setSending(true);
    const sampleNames = ["Rahul", "Priya", "Kabir", "Sneha", "Vikram"];
    const memberName = sampleNames[Math.floor(Math.random() * sampleNames.length)];

    const joinNotice: ChatMessage = {
      id: `join-${Date.now()}`,
      chatId: activeChat.id,
      senderName: "Group Event",
      senderId: 0,
      isBot: false,
      text: `${memberName} joined the group`,
      timestamp: new Date().toISOString(),
    };

    setMessagesByChat((prev) => ({
      ...prev,
      [activeChat.id]: [...(prev[activeChat.id] ?? []), joinNotice],
    }));

    try {
      const { res, data } = await postJsonWithRetry("/api/bot/welcome", {
        chatId: activeChat.id,
        chatType: activeChat.type,
        chatTitle: activeChat.title,
        memberName,
      });

      if (res.ok && typeof data.replyText === "string") {
        const botMsg: ChatMessage = {
          id: `welcome-${Date.now()}`,
          chatId: activeChat.id,
          senderName: status?.telegramBotUsername || botUsername,
          senderId: 0,
          isBot: true,
          text: data.replyText,
          detectedLanguage: "Hinglish · New Member Welcome",
          timestamp: new Date().toISOString(),
        };
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChat.id]: [...(prev[activeChat.id] ?? []), botMsg],
        }));
      }
      void onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to simulate member join.");
    } finally {
      setSending(false);
    }
  }

  async function handleSendRomanticNow() {
    if (!activeChat || sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const { res, data } = await postJsonWithRetry("/api/bot/romantic", {});
      if (res.ok && data.item && typeof data.item === "object") {
        const item = data.item as { id: string; text: string; createdAt: string };
        seenRomanticIdsRef.current.add(item.id);
        const botMsg: ChatMessage = {
          id: item.id,
          chatId: activeChat.id,
          senderName: status?.telegramBotUsername || botUsername,
          senderId: 0,
          isBot: true,
          text: item.text,
          detectedLanguage: `Hinglish · Auto Romantic SMS (Every ${romanticIntervalMinutes}m)`,
          timestamp: item.createdAt,
        };
        setMessagesByChat((prev) => ({
          ...prev,
          [activeChat.id]: [...(prev[activeChat.id] ?? []), botMsg],
        }));
      }
      void onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate romantic SMS.");
    } finally {
      setSending(false);
    }
  }

  async function handleSaveWelcome() {
    const trimmed = welcomeMessage.trim();
    if (trimmed.length < 5 || trimmed.length > 4000) {
      setWelcomeError("Welcome message must be between 5 and 4000 characters.");
      return;
    }
    setSavingWelcome(true);
    setWelcomeSaved(false);
    setWelcomeError(null);
    try {
      const res = await fetch("/api/bot/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ welcomeMessage: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWelcomeError(data.error || "Failed to save welcome message.");
      } else {
        setWelcomeMessage(data.welcomeMessage);
        setWelcomeSaved(true);
        void onRefreshData();
        setTimeout(() => setWelcomeSaved(false), 2000);
      }
    } catch {
      setWelcomeError("Network error while saving welcome message.");
    } finally {
      setSavingWelcome(false);
    }
  }

  async function handleResetWelcome() {
    setSavingWelcome(true);
    setWelcomeError(null);
    setWelcomeSaved(false);
    try {
      const res = await fetch("/api/bot/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ welcomeMessage: DEFAULT_WELCOME_MESSAGE }),
      });
      const data = await res.json();
      if (res.ok) {
        setWelcomeMessage(data.welcomeMessage);
        setWelcomeSaved(true);
        void onRefreshData();
        setTimeout(() => setWelcomeSaved(false), 2000);
      } else {
        setWelcomeError(data.error || "Failed to reset welcome message.");
      }
    } catch {
      setWelcomeError("Network error while resetting welcome message.");
    } finally {
      setSavingWelcome(false);
    }
  }

  async function handleSaveConfig() {
    setSavingConfig(true);
    setConfigSaved(false);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bot/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction,
          simulatorBotUsername: botUsername,
          autoRomanticEnabled,
          romanticIntervalMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save configuration.");
      } else {
        setConfigSaved(true);
        void onRefreshData();
        setTimeout(() => setConfigSaved(false), 2000);
      }
    } catch {
      setErrorMsg("Network error while saving configuration.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleResetConfig() {
    setSavingConfig(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bot/config/reset", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSystemInstruction(data.systemInstruction);
        setWelcomeMessage(data.welcomeMessage);
        setBotUsername(data.simulatorBotUsername);
        setAutoRomanticEnabled(data.autoRomanticEnabled);
        setRomanticIntervalMinutes(data.romanticIntervalMinutes);
        void onRefreshData();
      }
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleCreateChat(e: React.FormEvent) {
    e.preventDefault();
    if (!newChatTitle.trim()) return;
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: newChatType,
        title: newChatTitle.trim(),
      }),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      setNewChatTitle("");
      setShowNewChat(false);
      await onRefreshData();
      setSelectedChatId(data.chat.id);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Rail: Chat List & Bot Instruction */}
      <div className="lg:col-span-4 flex flex-col gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Simulated Chats</h2>
            <button
              type="button"
              onClick={() => setShowNewChat((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Chat
            </button>
          </div>

          {showNewChat && (
            <form
              onSubmit={handleCreateChat}
              className="p-3 bg-slate-50 border-b border-slate-200 space-y-2.5"
            >
              <input
                type="text"
                value={newChatTitle}
                onChange={(e) => setNewChatTitle(e.target.value)}
                placeholder="Group title or user name..."
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={newChatType}
                  onChange={(e) => setNewChatType(e.target.value as ChatType)}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-sky-600"
                >
                  <option value="supergroup">Supergroup</option>
                  <option value="group">Group</option>
                  <option value="private">Private DM</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewChat(false)}
                    className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {chats.map((chat) => {
              const isSelected = activeChat?.id === chat.id;
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => setSelectedChatId(chat.id)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected ? "bg-sky-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-sky-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {chat.type === "private" ? (
                        <User className="w-4 h-4" />
                      ) : (
                        <Users className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {chat.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {chat.type === "private" ? "Private" : "Group"}
                        {chat.lastLanguage ? ` · ${chat.lastLanguage}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {chat.messageCount} msg
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Dedicated Welcome Message & Group Rules Configuration */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Welcome Message & Group Rules
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sent automatically when new members join a group
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetWelcome}
              disabled={savingWelcome}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Default
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="welcome-message-input"
                className="text-xs font-medium text-slate-700"
              >
                Welcome & Rules Template
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {welcomeMessage.length} / 4000
              </span>
            </div>

            {showWelcomePreview ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-800 whitespace-pre-wrap max-h-56 overflow-y-auto">
                {welcomeMessage.includes("{name}")
                  ? welcomeMessage.replaceAll("{name}", "Rahul")
                  : `Welcome Rahul! ${welcomeMessage}`}
              </div>
            ) : (
              <textarea
                id="welcome-message-input"
                rows={8}
                value={welcomeMessage}
                onChange={(e) => {
                  setWelcomeMessage(e.target.value);
                  setWelcomeError(null);
                }}
                placeholder="Write the welcome greeting and group rules..."
                className="w-full px-3 py-2 text-xs leading-relaxed text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/15 focus:border-sky-600"
              />
            )}

            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                Placeholder <span className="font-mono">{`{name}`}</span> inserts member name.
              </p>
              <button
                type="button"
                onClick={() => setShowWelcomePreview((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {showWelcomePreview ? "Edit Text" : "Preview"}
              </button>
            </div>
          </div>

          {welcomeError && (
            <p className="text-xs text-red-700">{welcomeError}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveWelcome}
              disabled={savingWelcome}
              className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {welcomeSaved ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Welcome Saved
                </>
              ) : savingWelcome ? (
                "Saving..."
              ) : (
                "Save Welcome & Rules"
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleSimulateMemberJoin()}
              disabled={sending}
              className="py-2 px-3 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Test in Chat
            </button>
          </div>
        </section>

        {/* System Instruction & Auto Romantic SMS */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Bot Prompt & Automation</h2>
            <button
              type="button"
              onClick={handleResetConfig}
              disabled={savingConfig}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset All
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bot-username-input"
              className="block text-xs font-medium text-slate-700"
            >
              Bot Username
            </label>
            <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50 overflow-hidden focus-within:border-sky-600 focus-within:ring-2 focus-within:ring-sky-600/15">
              <span className="px-2.5 text-xs font-mono text-slate-500 select-none">@</span>
              <input
                id="bot-username-input"
                type="text"
                value={botUsername}
                onChange={(e) => setBotUsername(e.target.value)}
                className="w-full py-1.5 pr-3 text-sm font-mono bg-white text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="auto-romantic-toggle"
                className="text-xs font-medium text-slate-700 cursor-pointer"
              >
                Auto Romantic Group SMS
              </label>
              <input
                id="auto-romantic-toggle"
                type="checkbox"
                checked={autoRomanticEnabled}
                onChange={(e) => setAutoRomanticEnabled(e.target.checked)}
                className="h-4 w-4 accent-sky-600 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Interval (minutes · 120 = 2h)</span>
              <input
                type="number"
                min={1}
                max={1440}
                value={romanticIntervalMinutes}
                onChange={(e) =>
                  setRomanticIntervalMinutes(
                    Math.min(1440, Math.max(1, Number(e.target.value) || 120))
                  )
                }
                className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <label
              htmlFor="system-instruction-input"
              className="block text-xs font-medium text-slate-700"
            >
              AI System Instruction
            </label>
            <textarea
              id="system-instruction-input"
              rows={3}
              value={systemInstruction}
              onChange={(e) => setSystemInstruction(e.target.value)}
              className="w-full px-3 py-2 text-xs leading-relaxed text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/15 focus:border-sky-600"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={savingConfig}
            className="w-full py-2 px-4 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {configSaved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Configuration Saved
              </>
            ) : savingConfig ? (
              "Saving..."
            ) : (
              "Apply Bot Settings"
            )}
          </button>
        </section>
      </div>

      {/* Right Main Area: Live Telegram Chat Viewport */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[600px] max-h-[820px] overflow-hidden">
        {/* Chat Top Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                {activeChat ? activeChat.title : "Select a chat"}
              </h2>
              {activeChat && (
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  · {activeChat.type === "private" ? "Private Chat" : activeChat.type === "supergroup" ? "Supergroup" : "Group"}
                </span>
              )}
            </div>
            {activeChat && (
              <p className="text-xs font-mono tabular-nums text-slate-500">
                chat_id: {activeChat.id}
              </p>
            )}
          </div>

          {/* Sender Role Segmented Control */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Simulate as</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSenderIsAdmin(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !senderIsAdmin
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Member
              </button>
              <button
                type="button"
                onClick={() => setSenderIsAdmin(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  senderIsAdmin
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                Admin
              </button>
            </div>
          </div>
        </div>

        {/* Group Event Triggers */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            Group Automations:
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSimulateMemberJoin()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5 text-sky-600" />
              Simulate Member Join
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSendRomanticNow()}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Heart className="w-3.5 h-3.5 text-rose-600" />
              Send Romantic SMS
            </button>
          </div>
        </div>

        {/* Messages Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70">
          {activeMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <p className="text-sm font-medium text-slate-800">
                No messages in this simulated chat yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Send a message in Hindi, Bengali, Tamil, Hinglish, or English—or test New Member Welcome and Romantic SMS above.
              </p>
            </div>
          ) : (
            activeMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.isBot ? "items-start" : "items-end"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 border ${
                    msg.isBot
                      ? msg.isError
                        ? "bg-red-50 border-red-200 text-red-900"
                        : "bg-white border-slate-200 text-slate-900"
                      : "bg-sky-600 border-sky-600 text-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span
                      className={`text-xs font-medium ${
                        msg.isBot
                          ? msg.isError
                            ? "text-red-700"
                            : "text-sky-700"
                          : "text-sky-100"
                      }`}
                    >
                      {msg.senderName}
                    </span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        msg.isBot ? "text-slate-400" : "text-sky-100"
                      }`}
                    >
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                  {msg.detectedLanguage && (
                    <p className="mt-2 text-[11px] text-slate-500">
                      {msg.detectedLanguage}
                    </p>
                  )}
                </div>

                {msg.inlineButton && (
                  <a
                    href={msg.inlineButton.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-sky-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    <span>{msg.inlineButton.label}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-start">
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                Generating reply...
              </div>
            </div>
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Error Notice */}
        {errorMsg && (
          <div className="px-5 py-2.5 bg-red-50 border-t border-red-200 flex items-center gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Quick Language Prompts */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto">
          <span className="text-xs text-slate-500 mr-1 whitespace-nowrap shrink-0">
            Quick test:
          </span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={sending}
              onClick={() => void sendMessage(sample.text)}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-3"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Write in Hindi, Hinglish, Bengali, Tamil, English, or /broadcast <msg>..."
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
          />
          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            className="px-4 py-2.5 rounded-lg text-sm font-medium bg-sky-600 text-white hover:bg-sky-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
