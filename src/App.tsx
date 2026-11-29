import { useState, useEffect, useCallback } from "react";
import { Download } from "lucide-react";
import { SimulatorView } from "./components/SimulatorView";
import { ChatsDirectoryView } from "./components/ChatsDirectoryView";
import { BroadcastView } from "./components/BroadcastView";
import { PythonSourceView } from "./components/PythonSourceView";
import { PYTHON_BOT_CODE } from "./data/pythonSource";
import type { BotStatus, BroadcastRecord, TrackedChat } from "./types/bot";

type TabId = "simulator" | "chats" | "broadcast" | "source";

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: "simulator", label: "Simulator" },
  { id: "chats", label: "Tracked Chats" },
  { id: "broadcast", label: "Broadcast" },
  { id: "source", label: "Python Source" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>("simulator");
  const [chats, setChats] = useState<TrackedChat[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastRecord[]>([]);
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshData = useCallback(async () => {
    try {
      const [statusRes, chatsRes, broadcastsRes] = await Promise.all([
        fetch("/api/bot/status"),
        fetch("/api/chats"),
        fetch("/api/broadcasts"),
      ]);

      if (statusRes.ok) {
        setStatus((await statusRes.json()) as BotStatus);
      }
      if (chatsRes.ok) {
        const data = (await chatsRes.json()) as { chats: TrackedChat[] };
        setChats(data.chats);
      }
      if (broadcastsRes.ok) {
        const data = (await broadcastsRes.json()) as { broadcasts: BroadcastRecord[] };
        setBroadcasts(data.broadcasts);
      }
    } catch {
      // Ignore transient background refresh failures
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  function handleDownloadPythonBot() {
    const blob = new Blob([PYTHON_BOT_CODE], { type: "text/x-python;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bot.py";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer font-display"
          >
            BhashaBot Studio
          </button>

          <nav
            aria-label="Primary"
            className="flex items-center gap-6 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? "border-sky-600 text-slate-900"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadPythonBot}
              className="px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download bot.py
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {activeTab === "simulator" && "All-Language Telegram Group Bot Simulator"}
              {activeTab === "chats" && "Tracked Users & Groups Directory"}
              {activeTab === "broadcast" && "Admin Broadcast Console"}
              {activeTab === "source" && "Formatted Python Bot Source"}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {activeTab === "simulator" &&
                "Test /start, /broadcast, and real-time Gemini replies in Hindi, Bengali, Hinglish, Tamil, and English."}
              {activeTab === "chats" &&
                "Inspect and manage user_id and group chat_id records captured by /start and group message handlers."}
              {activeTab === "broadcast" &&
                "Deliver announcements across all tracked groups and private chats with delivery accounting."}
              {activeTab === "source" &&
                "Ready-to-run bot.py, requirements.txt, and .env.example restored from your Telegram bot script."}
            </p>
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {status
              ? `${status.trackedGroups} groups · ${status.trackedUsers} users`
              : "Loading workspace..."}
          </div>
        </div>

        {activeTab === "simulator" && (
          <SimulatorView
            chats={chats}
            status={status}
            onRefreshData={refreshData}
          />
        )}
        {activeTab === "chats" && (
          <ChatsDirectoryView
            chats={chats}
            status={status}
            loading={loading}
            onRefreshData={refreshData}
          />
        )}
        {activeTab === "broadcast" && (
          <BroadcastView
            chats={chats}
            broadcasts={broadcasts}
            onRefreshData={refreshData}
          />
        )}
        {activeTab === "source" && <PythonSourceView />}
      </main>
    </div>
  );
}
