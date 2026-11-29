import { useState, useMemo, useEffect } from "react";
import { Search, Plus, Trash2, Users, User, Download, UserPlus, BarChart3 } from "lucide-react";
import type {
  BotStatus,
  ChatType,
  MemberAdditionLog,
  MemberStat,
  TrackedChat,
} from "../types/bot";

interface ChatsDirectoryViewProps {
  chats: TrackedChat[];
  status: BotStatus | null;
  loading: boolean;
  onRefreshData: () => Promise<void>;
}

type FilterType = "all" | "groups" | "private";

export function ChatsDirectoryView({
  chats,
  status,
  loading,
  onRefreshData,
}: ChatsDirectoryViewProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [username, setUsername] = useState("");
  const [chatType, setChatType] = useState<ChatType>("supergroup");
  const [customId, setCustomId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [memberStats, setMemberStats] = useState<MemberStat[]>([]);
  const [memberAdditions, setMemberAdditions] = useState<MemberAdditionLog[]>([]);
  const [statsChatFilter, setStatsChatFilter] = useState<string>("all");
  const [statsTab, setStatsTab] = useState<"members" | "additions">("members");

  useEffect(() => {
    let active = true;
    fetch("/api/stats/members")
      .then((res) => res.json())
      .then((data: { members?: MemberStat[]; additions?: MemberAdditionLog[] }) => {
        if (!active) return;
        if (Array.isArray(data.members)) setMemberStats(data.members);
        if (Array.isArray(data.additions)) setMemberAdditions(data.additions);
      })
      .catch(() => {
        // Ignore transient fetch failure
      });
    return () => {
      active = false;
    };
  }, [chats]);

  const groupChats = useMemo(
    () => chats.filter((c) => c.type !== "private"),
    [chats]
  );

  const filteredMemberStats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberStats.filter((m) => {
      if (statsChatFilter !== "all" && String(m.chatId) !== statsChatFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.chatTitle.toLowerCase().includes(q) ||
        (m.username && m.username.toLowerCase().includes(q)) ||
        (m.addedByName && m.addedByName.toLowerCase().includes(q))
      );
    });
  }, [memberStats, statsChatFilter, search]);

  const filteredAdditions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberAdditions.filter((a) => {
      if (statsChatFilter !== "all" && String(a.chatId) !== statsChatFilter) return false;
      if (!q) return true;
      return (
        a.addedByName.toLowerCase().includes(q) ||
        a.memberName.toLowerCase().includes(q) ||
        a.chatTitle.toLowerCase().includes(q)
      );
    });
  }, [memberAdditions, statsChatFilter, search]);

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((chat) => {
      if (filter === "groups" && chat.type === "private") return false;
      if (filter === "private" && chat.type !== "private") return false;
      if (!q) return true;
      return (
        chat.title.toLowerCase().includes(q) ||
        String(chat.id).includes(q) ||
        (chat.username && chat.username.toLowerCase().includes(q)) ||
        (chat.lastLanguage && chat.lastLanguage.toLowerCase().includes(q))
      );
    });
  }, [chats, filter, search]);

  const totalMessages = useMemo(
    () => chats.reduce((acc, c) => acc + c.messageCount, 0),
    [chats]
  );

  async function handleAddChat(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const parsedId = customId.trim() ? Number(customId.trim()) : undefined;
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: parsedId,
          type: chatType,
          title: title.trim(),
          username: username.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to add chat.");
      } else {
        setTitle("");
        setUsername("");
        setCustomId("");
        setShowAddForm(false);
        await onRefreshData();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    await fetch(`/api/chats/${id}`, { method: "DELETE" });
    await onRefreshData();
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(chats, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tracked_telegram_chats.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Tracked Groups</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {status?.trackedGroups ?? chats.filter((c) => c.type !== "private").length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">groups_col collection</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Tracked Users</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {status?.trackedUsers ?? chats.filter((c) => c.type === "private").length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">users_col collection</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Processed Messages</p>
          <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totalMessages}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Across all tracked chats</p>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Telegram Runner</p>
            {(status?.telegramBotUsername || status?.telegramConflict || status?.telegramConnected) && (
              <button
                type="button"
                onClick={async () => {
                  await fetch(
                    status.telegramConnected
                      ? "/api/bot/polling/stop"
                      : "/api/bot/polling/reconnect",
                    { method: "POST" }
                  );
                  await onRefreshData();
                }}
                className="text-[11px] font-medium text-sky-700 hover:text-sky-800 whitespace-nowrap cursor-pointer"
              >
                {status.telegramConnected
                  ? "Pause"
                  : status.telegramConflict
                    ? "Reconnect"
                    : "Start Polling"}
              </button>
            )}
          </div>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {status?.telegramConnected
              ? `Live (@${status.telegramBotUsername})`
              : status?.telegramConflict
                ? `External Active (@${status.telegramBotUsername})`
                : status?.telegramBotUsername
                  ? `Standby (@${status.telegramBotUsername})`
                  : "Simulator Mode"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {status?.telegramConnected
              ? "Long-polling active via BOT_TOKEN"
              : status?.telegramConflict
                ? "Another server (e.g. Koyeb) is polling this token"
                : status?.telegramBotUsername
                  ? "Standby in preview so Koyeb handles live messages"
                  : "Set BOT_TOKEN in secrets for live polling"}
          </p>
        </div>
      </div>

      {/* Controls & Table Card */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, ID, or language..."
                className="pl-9 pr-3 py-1.5 w-64 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-sky-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: "all", label: "All Chats" },
                  { id: "groups", label: "Groups" },
                  { id: "private", label: "Private Users" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab.id
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Register Chat
            </button>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddChat}
            className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chat Type
              </label>
              <select
                value={chatType}
                onChange={(e) => setChatType(e.target.value as ChatType)}
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
              >
                <option value="supergroup">Supergroup</option>
                <option value="group">Group</option>
                <option value="private">Private User</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Title / First Name
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Delhi Founders"
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Username (Optional)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="@handle"
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Numeric ID (Optional)
              </label>
              <input
                type="text"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                placeholder="Auto-generated"
                className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 cursor-pointer"
              >
                {submitting ? "Adding..." : "Save"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {errorMsg && (
              <p className="md:col-span-5 text-xs text-red-700">{errorMsg}</p>
            )}
          </form>
        )}

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm font-medium text-slate-900">No matching chats found</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your search filter or register a new simulated group or user.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
              className="mt-4 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Chat Title / User</th>
                  <th className="py-2.5 px-4">Chat ID</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Last Language</th>
                  <th className="py-2.5 px-4 text-right">Messages</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredChats.map((chat) => (
                  <tr key={chat.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="text-slate-400">
                          {chat.type === "private" ? (
                            <User className="w-4 h-4" />
                          ) : (
                            <Users className="w-4 h-4" />
                          )}
                        </span>
                        <div>
                          <p className="font-medium text-slate-900">{chat.title}</p>
                          {chat.username && (
                            <p className="text-xs font-mono text-slate-500">
                              @{chat.username}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">
                      {chat.id}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 capitalize">
                      {chat.type}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {chat.source === "telegram" ? "Live Telegram" : "Simulator"}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">
                      {chat.lastLanguage || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {chat.messageCount}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(chat.id)}
                        title="Remove chat"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Member Stats & Group Additions Tracker */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Member Stats &amp; Group Additions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track group activity, added member counts, and who added whom (also via{" "}
              <span className="font-mono">/stats</span>,{" "}
              <span className="font-mono">/mystats</span>, and{" "}
              <span className="font-mono">/adds</span> in Telegram)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statsChatFilter}
              onChange={(e) => setStatsChatFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-sky-600"
            >
              <option value="all">All Groups</option>
              {groupChats.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStatsTab("members")}
                className={`px-3 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statsTab === "members"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Member Stats ({filteredMemberStats.length})
              </button>
              <button
                type="button"
                onClick={() => setStatsTab("additions")}
                className={`px-3 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statsTab === "additions"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Added Who ({filteredAdditions.length})
              </button>
            </div>
          </div>
        </div>

        {statsTab === "members" ? (
          filteredMemberStats.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500">
              No member stats recorded for this selection yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Member</th>
                    <th className="py-2.5 px-4">Group</th>
                    <th className="py-2.5 px-4">Added By</th>
                    <th className="py-2.5 px-4">Added Members</th>
                    <th className="py-2.5 px-4 text-right">Added Count</th>
                    <th className="py-2.5 px-4 text-right">Messages</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredMemberStats.map((m) => (
                    <tr
                      key={`${m.chatId}-${m.userId}`}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900">{m.name}</p>
                        <p className="text-xs font-mono text-slate-500">
                          {m.username ? `@${m.username}` : `ID: ${m.userId}`}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">{m.chatTitle}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {m.addedByName
                          ? m.addedByUsername
                            ? `${m.addedByName} (@${m.addedByUsername})`
                            : m.addedByName
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs truncate">
                        {m.addedMembers.length > 0
                          ? m.addedMembers.map((x) => x.name).join(", ")
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-sky-700 font-semibold">
                        {m.addedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                        {m.messageCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredAdditions.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-slate-500">
            No member additions recorded yet. Use Telegram or &quot;Simulate Member Join&quot; to
            track who added whom.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Added By (Inviter)</th>
                  <th className="py-2.5 px-4">Member Added</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAdditions.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-900">{a.addedByName}</p>
                      {a.addedByUsername && (
                        <p className="text-xs font-mono text-slate-500">@{a.addedByUsername}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-sky-700">{a.memberName}</p>
                      {a.memberUsername && (
                        <p className="text-xs font-mono text-slate-500">@{a.memberUsername}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{a.chatTitle}</td>
                    <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-slate-500">
                      {new Date(a.addedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
